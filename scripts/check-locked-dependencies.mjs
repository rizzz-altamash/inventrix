import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function dependencyDrift(manifest, lock, installed) {
  const names = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
  return names.flatMap(name => {
    const expected = lock.packages['node_modules/' + name]?.version;
    const actual = installed(name);
    return expected && expected === actual ? [] : [{ name, expected, actual }];
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
  const drift = dependencyDrift(read('package.json'), read('package-lock.json'), name => {
    try { return read('node_modules/' + name + '/package.json').version; }
    catch (error) {
      if (error.code === 'ENOENT') return 'missing';
      throw error;
    }
  });
  if (drift.length) {
    console.table(drift);
    process.exitCode = 1;
  } else console.log('Direct dependencies match the lockfile.');
}
