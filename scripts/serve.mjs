import { spawn } from 'node:child_process';

const ngBin = process.platform === 'win32' ? 'ng.cmd' : 'ng';
const child = spawn(ngBin, ['serve', ...process.argv.slice(2)], {
  stdio: ['inherit', 'pipe', 'pipe'],
  env: { ...process.env, FORCE_COLOR: '1' },
});

const blockStart = /Warning:\s*This is a simple server/i;
const blockEnd = /^\s*case\.\s*$/;
const hmrLine = /Component HMR has been enabled/;

function makeFilter(out) {
  let buf = '';
  let inBlock = false;
  let pendingBlank = false;
  return (chunk) => {
    buf += chunk.toString();
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      if (!inBlock && blockStart.test(line)) {
        inBlock = true;
        pendingBlank = true;
        continue;
      }
      if (inBlock) {
        if (blockEnd.test(line)) inBlock = false;
        continue;
      }
      if (hmrLine.test(line)) continue;
      if (pendingBlank && line.trim() === '') {
        pendingBlank = false;
        continue;
      }
      pendingBlank = false;
      out.write(line + '\n');
    }
  };
}

child.stdout.on('data', makeFilter(process.stdout));
child.stderr.on('data', makeFilter(process.stderr));

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => child.kill(sig));
}
