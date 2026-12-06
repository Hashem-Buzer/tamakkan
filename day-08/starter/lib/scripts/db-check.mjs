// Checks that the app can reach your local PostgreSQL, and creates the
// database named in DATABASE_URL if it is missing. Run: npm run db:check
import postgres from 'postgres'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('No DATABASE_URL. Copy .env.example to .env first.')
  process.exit(1)
}

async function check() {
  const sql = postgres(url, { connect_timeout: 5, onnotice: () => {} })
  try {
    const [{ server_version }] = await sql`show server_version`
    const [{ current_database }] = await sql`select current_database()`
    console.log(
      `Connected to PostgreSQL ${server_version.split(' ')[0]}, database "${current_database}"`
    )
  } finally {
    await sql.end()
  }
}

async function createDatabase() {
  const target = new URL(url)
  const name = target.pathname.slice(1)
  target.pathname = '/postgres'
  const sql = postgres(target.toString(), { connect_timeout: 5 })
  try {
    await sql`create database ${sql(name)}`
    console.log(`Created database "${name}"`)
  } finally {
    await sql.end()
  }
}

try {
  await check()
} catch (error) {
  if (error.code === '3D000') {
    await createDatabase()
    await check()
  } else {
    console.error(`Not connected: ${error.message || error.code}`)
    console.error(
      'Is PostgreSQL running? Is the password in .env right? See README.md.'
    )
    process.exitCode = 1
  }
}
