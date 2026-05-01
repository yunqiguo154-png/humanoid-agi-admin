const { spawn } = require('node:child_process')

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const children = []

function run(name, args) {
  const child = spawn(npmCommand, args, {
    stdio: 'inherit',
    shell: false,
  })

  children.push(child)

  child.on('exit', (code, signal) => {
    if (code && code !== 0) {
      console.error(`${name} exited with code ${code}`)
    }

    if (signal) {
      console.error(`${name} exited with signal ${signal}`)
    }
  })

  return child
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill()
    }
  }
}

process.on('SIGINT', () => {
  shutdown()
  process.exit(0)
})

process.on('SIGTERM', () => {
  shutdown()
  process.exit(0)
})

console.log('Starting mock backend on http://127.0.0.1:8000')
run('mock backend', ['run', 'mock:backend'])

console.log('Starting frontend dev server')
run('frontend', ['run', 'dev', '--', '--host', '127.0.0.1'])
