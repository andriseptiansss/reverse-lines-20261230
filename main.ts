// Reverse the lines of the single /input/<id>.in file into
// /output/<id>.out, byte for byte. Empty input gives empty output.
const fs = require("fs");
const path = require("path");

const inputDir = "/input";
const outputDir = "/output";

const inputName = fs
  .readdirSync(inputDir)
  .find((name) => name.endsWith(".in"));

if (!inputName) {
  process.exit(0);
}

const outputName = inputName.slice(0, -3) + ".out";
const data = fs.readFileSync(path.join(inputDir, inputName));

// Collect line ranges without decoding: LF (0x0A) ends a line, every
// other byte (CR, NUL, UTF-8, BOM, ...) is line content kept as-is.
const starts = [];
const ends = [];
let start = 0;
for (;;) {
  const idx = data.indexOf(10, start);
  if (idx === -1) break;
  starts.push(start);
  ends.push(idx);
  start = idx + 1;
}
// A trailing LF already closed the last line; only a non-empty tail
// after the final LF (or a file with no LF at all) is one more line.
if (start < data.length) {
  starts.push(start);
  ends.push(data.length);
}

fs.mkdirSync(outputDir, { recursive: true });
const fd = fs.openSync(path.join(outputDir, outputName), "w");

try {
  // Buffered writer: copy reversed lines into a 1 MiB chunk and flush.
  const chunk = Buffer.allocUnsafe(1 << 20);
  let pos = 0;
  const flush = () => {
    if (pos > 0) {
      fs.writeSync(fd, chunk, 0, pos);
      pos = 0;
    }
  };
  const push = (src, from, to) => {
    let offset = from;
    while (offset < to) {
      const room = chunk.length - pos;
      const take = Math.min(room, to - offset);
      src.copy(chunk, pos, offset, offset + take);
      pos += take;
      offset += take;
      if (pos === chunk.length) flush();
    }
  };

  for (let i = starts.length - 1; i >= 0; i--) {
    push(data, starts[i], ends[i]);
    if (pos === chunk.length) flush();
    chunk[pos++] = 10;
  }
  flush();
} finally {
  fs.closeSync(fd);
}
