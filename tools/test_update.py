import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from update import unpack, version

def make_zip(entries):
    buffer=io.BytesIO()
    with zipfile.ZipFile(buffer,"w") as archive:
        for name,contents in entries.items():
            archive.writestr(name,contents)
    return buffer.getvalue()

class UpdateTests(unittest.TestCase):
    def test_valid_release(self):
        buf=make_zip({"root/index.html":"<html>","root/version.json":'{"version":"1.0.0-rc.1"}'})
        with tempfile.TemporaryDirectory() as d:
            unpack(buf,Path(d),"1.0.0-rc.1")
            self.assertTrue((Path(d)/"index.html").is_file())
    def test_path_traversal(self):
        buf=make_zip({"root/../bad":"bad"})
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(ValueError):unpack(buf,Path(d),"1.0.0")
    def test_version_mismatch(self):
        buf=make_zip({"root/index.html":"<html>","root/version.json":'{"version":"0.9.0"}'})
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(ValueError):unpack(buf,Path(d),"1.0.0")
    def test_bad_version(self):
        with self.assertRaises(ValueError):version(json.dumps({"version":"../../bad"}).encode())

if __name__=="__main__":
    unittest.main()
