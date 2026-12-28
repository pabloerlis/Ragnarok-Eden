#!/usr/bin/env python3
"""Cross-language wire-format test using only generated test keys and fixtures."""
import base64
import importlib.util
import json
import subprocess
import shutil
import tempfile
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

spec=importlib.util.spec_from_file_location("encrypt_visual",Path(__file__).with_name("encrypt-visual-pack.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
pair=rsa.generate_private_key(public_exponent=65537,key_size=3072)
public=pair.public_key().public_bytes(serialization.Encoding.PEM,serialization.PublicFormat.SubjectPublicKeyInfo)
private=pair.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption())
pack=json.dumps({"schema":1,"images":[{"key":"npc:1","name":"Fixture","permission":"Original synthetic test","data":"TEST"}]}).encode()
encrypted=m.encrypt_pack(pack,public)
assert b"Fixture" not in encrypted and b"Original synthetic" not in encrypted
assert m.encrypt_pack(pack,public)!=encrypted
try:m.encrypt_pack(b'{"schema":1,"images":[{"key":"npc:1"}]}',public)
except ValueError:pass
else:raise AssertionError("Missing permission accepted.")
with tempfile.TemporaryDirectory() as d:
    p=Path(d)
    (p/"private.pem").write_bytes(private);(p/"encrypted.json").write_bytes(encrypted)
    (p/"pack.json").write_bytes(pack)
    wrong=rsa.generate_private_key(public_exponent=65537,key_size=3072)
    (p/"wrong.pem").write_bytes(wrong.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
    subprocess.run(["node","-e",r"""
const fs=require('fs'),c=require('crypto'),assert=require('assert'),d=process.argv[1];
const e=JSON.parse(fs.readFileSync(d+'/encrypted.json'));
const key=fs.readFileSync(d+'/private.pem'),wrong=fs.readFileSync(d+'/wrong.pem');
function decrypt(k,envelope){
  const content=c.privateDecrypt({key:k,padding:c.constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},Buffer.from(envelope.wrappedKey,'base64'));
  const buf=Buffer.from(envelope.ciphertext,'base64');
  const decipher=c.createDecipheriv('aes-256-gcm',content,Buffer.from(envelope.nonce,'base64'));
  decipher.setAAD(Buffer.from('Ragnarok-Eden:visual-pack:v1'));
  decipher.setAuthTag(buf.subarray(-16));
  return Buffer.concat([decipher.update(buf.subarray(0,-16)),decipher.final()]);
}
assert.deepStrictEqual(decrypt(key,e),fs.readFileSync(d+'/pack.json'));
assert.throws(()=>decrypt(wrong,e));
const buf=Buffer.from(e.ciphertext,'base64');buf[0]^=1;
assert.throws(()=>decrypt(key,{...e,ciphertext:buf.toString('base64')}));
""",str(p)],check=True)
    if shutil.which("javac"):
        env=json.loads(encrypted)
        for field,name in (("wrappedKey","wrapped"),("nonce","nonce"),("ciphertext","ciphertext")):
            (p/(name+".bin")).write_bytes(base64.b64decode(env[field]))
        root=Path(__file__).resolve().parents[1]
        subprocess.run(["javac","-d",d,str(root/"android/app/src/main/java/com/pabloerlis/ragnarokeden/VisualCrypto.java"),str(root/"scripts/VisualCryptoTest.java")],check=True)
        subprocess.run(["java","-cp",d,"VisualCryptoTest",d],check=True)
    else: print("JDK compiler unavailable: native Java interop deferred to CI.")
print("Visual encryption: roundtrip, wrong key, tampering and permissions passed.")
