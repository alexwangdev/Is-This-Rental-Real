// Difference hash: a photo's fingerprint that survives resizing and recompression.
// It is computed in the browser, so photos never leave the device.

// Shrinking straight to 9 by 8 gives different pixels for different source sizes. Drawing
// at a fixed size first and averaging whole blocks does not.
const COLUMNS = 9;
const ROWS = 8;
const BLOCK = 32;

function averageBlocks(image) {
  const canvas = document.createElement("canvas");
  canvas.width = COLUMNS * BLOCK;
  canvas.height = ROWS * BLOCK;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const sums = new Float64Array(COLUMNS * ROWS);
  for (let i = 0; i < data.length; i += 4) {
    const pixel = i / 4;
    const column = Math.floor((pixel % canvas.width) / BLOCK);
    const row = Math.floor(pixel / canvas.width / BLOCK);
    sums[row * COLUMNS + column] += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  }
  return sums.map(sum => sum / BLOCK ** 2);
}

/** Returns 16 hex digits, or null when the image is too plain to tell apart from others. */
export async function hashPhoto(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const greys = averageBlocks(image);
  const grey = (x, y) => greys[y * COLUMNS + x];
  let bits = "";
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) bits += grey(x, y) > grey(x + 1, y) + 1 ? "1" : "0";
  }
  const ones = bits.split("1").length - 1;
  if (ones < 8 || ones > 56) return null;
  return BigInt(`0b${bits}`).toString(16).padStart(16, "0");
}
