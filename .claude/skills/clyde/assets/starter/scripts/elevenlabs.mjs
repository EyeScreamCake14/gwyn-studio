import { execFileSync } from 'node:child_process';

const model = 'eleven_multilingual_v2';
const format = 'mp3_44100_128';

// Keep credentials in a closure. Only the provider name belongs in the story JSON.
export function elevenLabs(rate, env = process.env, request = fetch) {
  const apiKey = env.ELEVENLABS_API_KEY?.trim();
  const voiceId = env.ELEVENLABS_VOICE_ID?.trim();
  if (!apiKey) throw Error('Set ELEVENLABS_API_KEY as a secret to use ElevenLabs.');
  if (!voiceId || !/^[A-Za-z0-9_-]{1,128}$/.test(voiceId))
    throw Error('Set ELEVENLABS_VOICE_ID to a valid voice ID from your ElevenLabs account.');
  const url = 'https://api.elevenlabs.io/v1/text-to-speech/' + voiceId + '?output_format=' + format;
  return {
    cacheKey: ['elevenlabs', voiceId, model, format, rate],
    async generate(text) {
      let audio;
      let response;
      try {
        response = await request(url, {
          method: 'POST',
          redirect: 'error',
          headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, model_id: model }),
          signal: AbortSignal.timeout(60000),
        });
        if (response.ok) audio = Buffer.from(await response.arrayBuffer());
      } catch {
        // A request may have been billed even if the response was lost.
        throw Error('ElevenLabs connection failed. Check usage before retrying.');
      }
      if (!response.ok) {
        const hint =
          {
            401: 'Check API key permissions and available credits.',
            403: 'Check access to speech generation and the selected voice.',
            404: 'Check the selected voice ID.',
            429: 'Check your rate limit and credits before retrying.',
          }[response.status] ?? 'Check the voice, model and account settings.';
        throw Error('ElevenLabs returned HTTP ' + response.status + '. ' + hint);
      }
      try {
        const pcm = execFileSync(
          'ffmpeg',
          [
            '-v',
            'error',
            '-f',
            'mp3',
            '-i',
            'pipe:0',
            '-ac',
            '1',
            '-ar',
            String(rate),
            '-f',
            'f32le',
            'pipe:1',
          ],
          {
            input: audio,
            env: { PATH: process.env.PATH },
            maxBuffer: 12000000,
            stdio: 'pipe',
            timeout: 15000,
            killSignal: 'SIGKILL',
          },
        );
        const samples = new Float32Array(Uint8Array.from(pcm).buffer);
        if (!samples.some((s) => Math.abs(s) > 0.001)) throw Error();
        return samples;
      } catch {
        throw Error('Could not decode audible speech from ElevenLabs. Check FFmpeg and the voice.');
      }
    },
  };
}
