import { connectDatabase, disconnectDatabase } from '../src/config/database.js'
import { User } from '../src/models/User.js'

const email = process.argv[2]?.trim().toLowerCase()
if (!email) throw new Error('Usage: npm run promote-admin -- admin@example.com')

try {
  await connectDatabase()
  const user = await User.findOneAndUpdate({ email }, { $set: { role: 'admin', accountStatus: 'active' } }, { new: true }).select('email role accountStatus -_id').lean()
  if (!user) throw new Error(`No user found for ${email}`)
  console.log(`Admin access enabled for ${user.email}`)
} finally {
  await disconnectDatabase()
}
