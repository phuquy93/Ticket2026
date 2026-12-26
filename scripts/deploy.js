// Build + upload dist/ lên host Production qua FTP.
//
//   npm run deploy                  build, hỏi xác nhận rồi upload lên Production
//   npm run deploy -- --no-build    bỏ qua bước build, upload dist/ hiện có
//   npm run deploy -- --clean       xoá file trong static/ trên server không còn trong bản build
//   npm run deploy -- --yes         không hỏi xác nhận
//
// Thông tin host/user/password đọc từ deploy.local.json (không commit, xem deploy.example.json).
//
// Lưu ý: vue.config.js đang tắt filenameHashing vì PHP trên server gọi cố định /static/js/app.js.
// Nếu bật lại hash khi PHP chưa đọc index.html mới: trang vẫn ở bản cũ, và --clean sẽ xoá app.js
// mà PHP đang gọi -> trắng trang.

const fs = require('fs')
const path = require('path')
const readline = require('readline/promises')
const { execSync } = require('child_process')
const ftp = require('basic-ftp')

const ROOT = path.resolve(__dirname, '..')
const DIST = path.join(ROOT, 'dist')
const CONFIG_FILE = path.join(ROOT, 'deploy.local.json')

const flags = new Set(process.argv.slice(2))

function fail(msg) {
  console.error('\x1b[31m✖ ' + msg + '\x1b[0m')
  process.exit(1)
}

function loadConfig() {
  if (!fs.existsSync(CONFIG_FILE)) {
    fail('Chưa có deploy.local.json — copy deploy.example.json thành deploy.local.json rồi điền thông tin.')
  }
  const cfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
  for (const key of ['host', 'user', 'password']) {
    if (!cfg[key]) fail(`Chưa điền "${key}" trong deploy.local.json`)
  }
  return cfg
}

// Liệt kê toàn bộ file trong dir, đường dẫn dạng posix tương đối
function listLocalFiles(dir, base = '') {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listLocalFiles(full, rel))
    else out.push({ rel, full, size: fs.statSync(full).size })
  }
  return out
}

// Liệt kê đệ quy file trên server dưới remoteDir, trả về đường dẫn posix tương đối so với remoteRoot
async function listRemoteFiles(client, remoteRoot, rel) {
  let entries
  try {
    entries = await client.list(path.posix.join(remoteRoot, rel))
  } catch {
    return []
  }
  const out = []
  for (const f of entries) {
    if (f.name === '.' || f.name === '..') continue
    const child = `${rel}/${f.name}`
    if (f.isDirectory) out.push(...await listRemoteFiles(client, remoteRoot, child))
    else out.push(child)
  }
  return out
}

async function main() {
  const cfg = loadConfig()
  const remoteRoot = cfg.remoteDir || '/'

  if (!flags.has('--yes')) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    const answer = await rl.question(`\x1b[33m⚠ Deploy lên PRODUCTION (${cfg.host}:${remoteRoot})? (y/N) \x1b[0m`)
    rl.close()
    if (answer.trim().toLowerCase() !== 'y') fail('Đã huỷ.')
  }

  if (!flags.has('--no-build')) {
    console.log('▶ npm run build:prod')
    execSync('npm run build:prod', { cwd: ROOT, stdio: 'inherit' })
  }
  if (!fs.existsSync(path.join(DIST, 'index.html'))) fail('Không thấy dist/index.html — build lỗi?')

  const files = listLocalFiles(DIST)
  // index.html upload sau cùng để người dùng không tải index mới khi static/ chưa lên đủ
  files.sort((a, b) => (a.rel === 'index.html') - (b.rel === 'index.html'))

  console.log(`▶ Kết nối ftp://${cfg.user}@${cfg.host}:${cfg.port || 21} → ${remoteRoot}`)
  const client = new ftp.Client(30000)
  try {
    await client.access({
      host: cfg.host,
      port: cfg.port || 21,
      user: cfg.user,
      password: cfg.password,
      secure: cfg.secure || false
    })

    const remotePath = rel => path.posix.join(remoteRoot, rel)

    const dirs = [...new Set(files.map(f => path.posix.dirname(f.rel)).filter(d => d !== '.'))]
    for (const dir of dirs) {
      await client.ensureDir(remotePath(dir))
      await client.cd('/')
    }

    console.log(`▶ Upload ${files.length} file`)
    for (const f of files) {
      await client.uploadFrom(f.full, remotePath(f.rel))
      console.log(`  ↑ ${f.rel}  (${(f.size / 1024).toFixed(1)} KB)`)
    }

    if (flags.has('--clean')) {
      const local = new Set(files.map(f => f.rel))
      const stale = (await listRemoteFiles(client, remoteRoot, 'static')).filter(rel => !local.has(rel))
      for (const rel of stale) {
        await client.remove(remotePath(rel))
        console.log(`  ✖ ${rel}`)
      }
      console.log(`▶ Đã xoá ${stale.length} file cũ trong static/`)
    }

    console.log('\x1b[32m✔ Deploy PRODUCTION xong\x1b[0m')
  } finally {
    client.close()
  }
}

main().catch(err => fail(err.message || err))
