// generate_textures.js
import { spawn } from 'child_process';

export function generateTextures() {
  return new Promise((resolve, reject) => {
    console.log('🌱 Generating textures...');

    // Spawn Python process
    const py = spawn('py', ['src/test/generate_textures.py']);

    // Print Python output in Node console
    py.stdout.on('data', (data) => process.stdout.write(`[Python] ${data}`));
    py.stderr.on('data', (data) => process.stderr.write(`[Python ERROR] ${data}`));

    py.on('close', (code) => {
      if (code === 0) {
        console.log('✅ Textures generated successfully!');
        resolve();
      } else {
        reject(new Error(`Python exited with code ${code}`));
      }
    });
  });
}
