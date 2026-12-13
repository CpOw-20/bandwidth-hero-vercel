const express = require('express');
let sharp;
try {
  sharp = require('sharp');
} catch (e) {
  console.error('Sharp load error:', e);
}

const app = express();

app.use(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Expose-Headers', 'x-original-size, x-bytes-saved, content-type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const imageUrl = req.query.url;
  if (!imageUrl) {
    return res.status(200).send('bandwidth-hero-proxy');
  }

  if (!sharp) {
    return res.redirect(302, imageUrl);
  }

  try {
    const isJpeg = req.query.jpeg === '1';
    const grayscale = req.query.bw === '1';
    const quality = Math.min(100, Math.max(1, parseInt(req.query.quality || req.query.l || '40', 10) || 40));
    const maxWidth = parseInt(req.query.max_width || '0', 10) || 0;

    const parsedUrl = new URL(imageUrl);
    const response = await fetch(imageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
        'Referer': parsedUrl.origin + '/'
      }
    });

    if (!response.ok) {
      return res.redirect(302, imageUrl);
    }

    const inputBuffer = Buffer.from(await response.arrayBuffer());
    const originalSize = inputBuffer.length;

    let pipeline = sharp(inputBuffer, { animated: false, limitInputPixels: false });
    if (grayscale) pipeline = pipeline.grayscale();
    if (maxWidth > 0) pipeline = pipeline.resize({ width: maxWidth, withoutEnlargement: true });

    const outputBuffer = isJpeg
      ? await pipeline.jpeg({ quality, progressive: true }).toBuffer()
      : await pipeline.webp({ quality, effort: 2 }).toBuffer();

    res.setHeader('Content-Type', isJpeg ? 'image/jpeg' : 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('x-original-size', String(originalSize));
    res.setHeader('x-bytes-saved', String(Math.max(0, originalSize - outputBuffer.length)));

    return res.status(200).send(outputBuffer);
  } catch (err) {
    return res.redirect(302, imageUrl);
  }
});

module.exports = app;
