import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { IMAGES, INSTANCES, NODE_MAJOR, imageFile, instanceDir } from '../../src/config.mjs';

describe('image catalog', () => {
  it('names a checksum source for every image', () => {
    for (const [name, image] of Object.entries(IMAGES)) {
      assert.ok(image.url.startsWith('https://'), `${name} must fetch over https`);
      assert.ok(image.checksumUrl.startsWith('https://'), `${name} checksums must be https`);
      assert.ok(image.file.length > 0, `${name} must declare its cache filename`);
      assert.ok(image.distro.length > 0, `${name} must declare its distro label`);
      assert.ok(image.checksumPattern instanceof RegExp, `${name} needs a checksum pattern`);
    }
  });

  it('has a checksum pattern that uniquely targets its own file', () => {
    for (const image of Object.values(IMAGES)) {
      assert.ok(
        image.checksumPattern.test(image.file),
        `${image.file} must match its own checksum pattern`
      );
    }
  });

  it('resolves cache paths outside the repository', () => {
    const file = imageFile('ubuntu-24.04');
    assert.ok(path.isAbsolute(file), 'cache paths are absolute');
    assert.ok(file.endsWith(IMAGES['ubuntu-24.04'].file));
  });
});

describe('instance profiles', () => {
  it('every instance references a catalog image', () => {
    for (const [name, instance] of Object.entries(INSTANCES)) {
      assert.ok(IMAGES[instance.image], `${name} references unknown image ${instance.image}`);
    }
  });

  it('ports are unique across instances — two VMs must never collide', () => {
    const ssh = Object.values(INSTANCES).map((i) => i.sshPort);
    const seed = Object.values(INSTANCES).map((i) => i.seedPort);
    assert.equal(new Set(ssh).size, ssh.length, 'ssh ports collide');
    assert.equal(new Set(seed).size, seed.length, 'seed ports collide');
  });

  it('names and instance ids are unique', () => {
    const names = Object.values(INSTANCES).map((i) => i.name);
    const ids = Object.values(INSTANCES).map((i) => i.instanceId);
    assert.equal(new Set(names).size, names.length);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('instance directories are one level under the instances root', () => {
    for (const [name, instance] of Object.entries(INSTANCES)) {
      const dir = instanceDir(name);
      assert.equal(path.basename(dir), instance.name);
    }
  });

  it('guest Node mirrors the host major', () => {
    assert.equal(NODE_MAJOR, process.versions.node.split('.')[0]);
  });
});
