import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
if (!JSON.parse(readFileSync('assets/timing.json')).demo) throw Error('Use the supplied mix for production.')
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-n',
    '-f',
    'lavfi',
    '-i',
    'aevalsrc=0.19*sin(2*PI*470*t)*exp(-43*max(0\\,t-1.066667))*gte(t\\,1.066667)+0.112*sin(2*PI*890*t)*exp(-4*max(0\\,t-1.167))*gte(t\\,1.167):s=44100:d=3',
    '-ac',
    '2',
    '-c:a',
    'aac',
    'assets/sound.m4a',
  ],
  { stdio: 'inherit' },
)
