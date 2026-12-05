/* রিলিজের আগে চালাও: node tools/stamp-sw.js
   অ্যাপের ফাইলের হ্যাশ থেকে sw.js-এর VERSION বদলে দেয়, যাতে পুরোনো ক্যাশ বাতিল হয়। */
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var root = path.join(__dirname, '..');
var sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
var files = (sw.match(/APP_SHELL = \[([\s\S]*?)\]/)[1].match(/'\.\/[^']*'/g) || []).map(function (s) { return s.slice(3, -1); });
var h = crypto.createHash('sha256');
files.forEach(function (f) {
  var p = path.join(root, f || 'index.html');
  if (fs.existsSync(p) && fs.statSync(p).isFile()) h.update(fs.readFileSync(p));
  else if (f) { console.error('ফাইল নেই: ' + f); process.exit(1); }
});
var v = 'wss-' + h.digest('hex').slice(0, 10);
fs.writeFileSync(path.join(root, 'sw.js'), sw.replace(/var VERSION = '[^']*';/, "var VERSION = '" + v + "';"));
console.log('SW VERSION =', v, '(' + files.length + ' ফাইল)');
