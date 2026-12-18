// Copies the production build (dist/) into the repository root, which is what
// GitHub Pages serves (Settings → Pages → Deploy from branch: main, / root).
// Usage: npm run publish-site   then commit and push.
import fs from 'node:fs'
import path from 'node:path'

const dist = path.resolve('dist')
const root = path.resolve('..')
if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('Run the build first: dist/index.html not found')

// Old hashed bundles are replaced, not accumulated
fs.rmSync(path.join(root, 'assets'), { recursive: true, force: true })
for (const name of fs.readdirSync(dist)) {
  fs.cpSync(path.join(dist, name), path.join(root, name), { recursive: true })
}
fs.writeFileSync(path.join(root, '.nojekyll'), '') // serve files starting with _ as-is
console.log('Published dist/ to the repository root:', fs.readdirSync(dist).join(', '))
