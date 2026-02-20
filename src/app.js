// ── Helpers ────────────────────────────────────────────────────────────────

function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

function getExt(filename) {
    const parts = filename.split('.')
    return parts.length > 1 ? parts.pop() : '?'
}

// ── Elements ───────────────────────────────────────────────────────────────

const dropZone = document.getElementById('drop-zone')
const fileInput = document.getElementById('file-input')
const fileList = document.getElementById('file-list')
const emptyState = document.getElementById('empty-state')
const uploadStatus = document.getElementById('upload-status')
const progressBar = document.getElementById('progress-bar')
const uploadMsg = document.getElementById('upload-msg')
const refreshBtn = document.getElementById('refresh-btn')
const fileCountBadge = document.getElementById('file-count-badge')

// ── File listing ───────────────────────────────────────────────────────────

async function loadFiles() {
    refreshBtn.classList.add('spinning')
    try {
        const res = await fetch('/files')
        const files = await res.json()

        fileCountBadge.textContent = files.length + (files.length === 1 ? ' file' : ' files')

        // Clear existing cards (but not empty state)
        Array.from(fileList.querySelectorAll('.file-card')).forEach((el) => el.remove())

        if (files.length === 0) {
            emptyState.style.display = 'flex'
        } else {
            emptyState.style.display = 'none'
            files.forEach((file) => fileList.appendChild(createFileCard(file)))
        }
    } catch (err) {
        console.error('Failed to load files', err)
    } finally {
        refreshBtn.classList.remove('spinning')
    }
}

function createFileCard(file) {
    const card = document.createElement('div')
    card.className = 'file-card'
    card.dataset.name = file.name

    const ext = getExt(file.name)
    const date = new Date(file.modified).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    })

    card.innerHTML = `
        <div class="file-icon">${ext}</div>
        <div class="file-info">
            <div class="file-name" title="${file.name}">${file.name}</div>
            <div class="file-meta">${formatSize(file.size)} &middot; ${date}</div>
        </div>
        <div class="file-actions">
            <button class="btn btn-download" data-name="${file.name}">Download</button>
            <button class="btn btn-delete" data-name="${file.name}">Delete</button>
        </div>
    `

    card.querySelector('.btn-download').addEventListener('click', () => downloadFile(file.name))
    card.querySelector('.btn-delete').addEventListener('click', () => deleteFile(file.name, card))

    return card
}

// ── Download ───────────────────────────────────────────────────────────────

function downloadFile(name) {
    const a = document.createElement('a')
    a.href = `/files/${encodeURIComponent(name)}`
    a.download = name
    a.click()
}

// ── Delete ─────────────────────────────────────────────────────────────────

async function deleteFile(name, cardEl) {
    cardEl.style.opacity = '0.4'
    cardEl.style.pointerEvents = 'none'
    try {
        const res = await fetch(`/files/${encodeURIComponent(name)}`, { method: 'DELETE' })
        if (res.ok) {
            cardEl.style.transition = 'opacity 0.2s, transform 0.2s'
            cardEl.style.opacity = '0'
            cardEl.style.transform = 'translateX(20px)'
            setTimeout(() => {
                cardEl.remove()
                checkEmpty()
            }, 200)
            fileCountBadge.textContent = parseInt(fileCountBadge.textContent) - 1 + ' files'
        } else {
            cardEl.style.opacity = '1'
            cardEl.style.pointerEvents = 'auto'
        }
    } catch (err) {
        cardEl.style.opacity = '1'
        cardEl.style.pointerEvents = 'auto'
    }
}

function checkEmpty() {
    if (!fileList.querySelector('.file-card')) {
        emptyState.style.display = 'flex'
        fileCountBadge.textContent = '0 files'
    }
}

// ── Upload ─────────────────────────────────────────────────────────────────

async function uploadFiles(files) {
    if (!files.length) return

    const fd = new FormData()
    for (const f of files) fd.append('files', f)

    uploadStatus.classList.remove('hidden')
    progressBar.style.width = '0%'
    uploadMsg.textContent = `Uploading ${files.length} file${files.length > 1 ? 's' : ''}...`

    // Animate progress bar (XHR gives real progress, fetch doesn't — use XHR)
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/upload')

    xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
            const pct = Math.round((e.loaded / e.total) * 100)
            progressBar.style.width = pct + '%'
        }
    })

    xhr.addEventListener('load', () => {
        progressBar.style.width = '100%'
        uploadMsg.textContent = '✓ Upload complete!'
        setTimeout(() => uploadStatus.classList.add('hidden'), 1800)
        loadFiles()
    })

    xhr.addEventListener('error', () => {
        uploadMsg.textContent = '✗ Upload failed. Try again.'
        setTimeout(() => uploadStatus.classList.add('hidden'), 2500)
    })

    xhr.send(fd)
}

// ── Drag & drop ─────────────────────────────────────────────────────────────

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault()
    dropZone.classList.add('dragover')
})

dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'))

dropZone.addEventListener('drop', (e) => {
    e.preventDefault()
    dropZone.classList.remove('dragover')
    uploadFiles([...e.dataTransfer.files])
})

dropZone.addEventListener('click', (e) => {
    if (e.target.tagName !== 'LABEL') fileInput.click()
})

fileInput.addEventListener('change', () => {
    uploadFiles([...fileInput.files])
    fileInput.value = ''
})

refreshBtn.addEventListener('click', loadFiles)

// ── Init ───────────────────────────────────────────────────────────────────

loadFiles()
