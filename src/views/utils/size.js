/**
 * A file size as shown: "12 KB", "8.9 MB"
 *
 * @param {Number} bytes
 * @returns {String}
 */
export default function formatSize(bytes) {
  return bytes < 1e6
    ? `${Math.max(1, Math.round(bytes / 1e3))} KB`
    : `${(bytes / 1e6).toFixed(1)} MB`;
}
