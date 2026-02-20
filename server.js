import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import { existsSync, mkdirSync } from 'fs'
import multer from 'multer'
import 'dotenv/config'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3050
if (PORT === 3050) console.warn('Couldnt find PORT in .env file, using 3050 instead')

// Ensure cloud_files folder exists
const CLOUD_DIR = path.join(__dirname, 'cloud_files')
if (!existsSync(CLOUD_DIR)) mkdirSync(CLOUD_DIR)

// Multer storage config — saves to cloud_files, keeps original filename
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, CLOUD_DIR),
    filename: (_req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9)
        const ext = path.extname(file.originalname)
        cb(null, path.basename(file.originalname, ext) + '-' + unique + ext)
    },
})
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } }) // 50 MB limit

// Guard against path traversal — returns null if path escapes CLOUD_DIR
function safeFilePath(filename) {
    const resolved = path.resolve(CLOUD_DIR, filename)
    if (!resolved.startsWith(CLOUD_DIR + path.sep) && resolved !== CLOUD_DIR) return null
    return resolved
}

app.use(express.static(path.join(__dirname, 'src')))

// Serve index.html
app.get('/', (_req, res) => {
    res.sendFile(path.join(__dirname, 'src', 'index.html'))
})

// Upload endpoint — accepts multiple files under field name "files"
app.post('/upload', upload.array('files'), (req, res) => {
    const uploaded = req.files.map((f) => ({ name: f.filename, size: f.size }))
    res.json({ success: true, files: uploaded })
})

// List all files in cloud_files
app.get('/files', (_req, res) => {
    import('fs').then(({ readdirSync, statSync }) => {
        const files = readdirSync(CLOUD_DIR).map((name) => {
            const stat = statSync(path.join(CLOUD_DIR, name))
            return { name, size: stat.size, modified: stat.mtime }
        })
        res.json(files)
    })
})

// Download a file
app.get('/files/:filename', (req, res) => {
    const filePath = safeFilePath(req.params.filename)
    if (!filePath || !existsSync(filePath)) return res.status(404).json({ error: 'File not found' })
    res.download(filePath)
})

// Delete a file
app.delete('/files/:filename', (req, res) => {
    import('fs').then(({ unlinkSync }) => {
        const filePath = safeFilePath(req.params.filename)
        if (!filePath || !existsSync(filePath))
            return res.status(404).json({ error: 'File not found' })
        unlinkSync(filePath)
        res.json({ success: true })
    })
})

app.listen(PORT, () => console.log(`Server running on PORT : ${PORT}`))
