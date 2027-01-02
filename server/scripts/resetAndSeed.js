// server/scripts/resetAndSeed.js
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config(); // fallback if run from server/

const mongoose = require('mongoose');

let bcrypt;
try {
  bcrypt = require('bcryptjs');
} catch {
  bcrypt = require('bcrypt');
}

const { User } = require('../models/user');
const Position = require('../models/Position');
const { Department } = require('../models/department');
const venueModule = require('../models/venue');
const Venue = venueModule.Venue || venueModule;

const DEFAULT_PASSWORD = 'bitsathy06';

const POSITIONS = [
  {
    name: 'Admin',
    code: 'ADMIN',
    description: 'Full system administration access',
    hierarchyLevel: 1,
    maxPerDepartment: null,
    limitScope: 'organization',
    permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: false, isAdmin: true },
    isSystem: true
  },
  {
    name: 'Principal',
    code: 'PR',
    description: 'Head of the organization (1 per organization)',
    hierarchyLevel: 5,
    maxPerDepartment: 1,
    limitScope: 'organization',
    permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: true
  },
  {
    name: 'Acting Principal',
    code: 'APR',
    description: 'Temporary or demoted Principal',
    hierarchyLevel: 8,
    maxPerDepartment: null,
    limitScope: 'organization',
    permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'HOD',
    code: 'HOD',
    description: 'Head of Department with meeting approval authority',
    hierarchyLevel: 10,
    maxPerDepartment: 1,
    limitScope: 'department',
    permissions: { canApproveMeetings: true, isHodLevel: true, isActingHod: false, isAdmin: false },
    isSystem: true
  },
  {
    name: 'Acting HOD',
    code: 'AHOD',
    description: 'Temporary or delegated Head of Department',
    hierarchyLevel: 15,
    maxPerDepartment: 1,
    limitScope: 'department',
    permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: true, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Professor',
    code: 'PROF',
    description: 'Professor',
    hierarchyLevel: 25,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Associate Professor',
    code: 'ASCPROF',
    description: 'Associate professor',
    hierarchyLevel: 30,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Lecturer',
    code: 'LEC',
    description: 'Lecturer / teaching faculty',
    hierarchyLevel: 55,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  }
];

const DEPARTMENTS = [
  { name: 'Information Technology', fullName: 'Information Technology', code: 'IT', description: 'Dept. of IT' },
  { name: 'Computer Science', fullName: 'Computer Science and Engineering', code: 'CS', description: 'Dept. of CSE' },
  { name: 'Computer Science (BS)', fullName: 'Computer Science and Business Systems', code: 'CB', description: 'Dept. of CSBS' },
  { name: 'Mathematics', fullName: 'Mathematics', code: 'MA', description: 'Dept. of Mathematics' },
  { name: 'Physics', fullName: 'Physics', code: 'PH', description: 'Dept. of Physics' }
];

const VENUES = [
  { name: 'Seminar Hall A', code: 'SHA', building: 'Main Block', capacity: 120, isActive: true },
  { name: 'Board Room', code: 'BR1', building: 'Admin Block', capacity: 25, isActive: true },
  { name: 'Conference Room 1', code: 'CR1', building: 'IT Block', capacity: 40, isActive: true },
  { name: 'Auditorium', code: 'AUD', building: 'Central Block', capacity: 500, isActive: true }
];

// Each email is built as `${firstName.toLowerCase()}.${deptCode.toLowerCase()}23@bitsathy.ac.in`
const USERS_SEED = [
  { firstName: 'Admin', lastName: 'User', facultyId: 'ADM001', deptCode: 'IT', positionName: 'Admin', phone: '9876543210' },
  { firstName: 'Palanisamy', lastName: 'C', facultyId: 'ADM002', deptCode: 'IT', positionName: 'Principal', phone: '9876543211' },

  // HODs (1 per department)
  { firstName: 'Dharnesh', lastName: 'K', facultyId: 'IT001', deptCode: 'IT', positionName: 'HOD', phone: '9876543212' },
  { firstName: 'Sanjith', lastName: 'S', facultyId: 'CS001', deptCode: 'CS', positionName: 'HOD', phone: '9876543213' },
  { firstName: 'Dharunkumar', lastName: 'M', facultyId: 'CB001', deptCode: 'CB', positionName: 'HOD', phone: '9876543214' },
  { firstName: 'Sunita', lastName: 'Reddy', facultyId: 'MA001', deptCode: 'MA', positionName: 'HOD', phone: '9876543215' },
  { firstName: 'Vikram', lastName: 'Singh', facultyId: 'PH001', deptCode: 'PH', positionName: 'HOD', phone: '9876543216' },

  // Faculty & Staff
  { firstName: 'Arun', lastName: 'Kumar', facultyId: 'IT002', deptCode: 'IT', positionName: 'Professor', phone: '9876543217' },
  { firstName: 'Priya', lastName: 'Nair', facultyId: 'CS002', deptCode: 'CS', positionName: 'Associate Professor', phone: '9876543218' },
  { firstName: 'Karthik', lastName: 'R', facultyId: 'CB002', deptCode: 'CB', positionName: 'Lecturer', phone: '9876543219' }
];

async function run() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/meeting-system';
  await mongoose.connect(uri);
  console.log('✅ Connected to MongoDB');

  // 1. Delete all existing data in every collection
  const collections = await mongoose.connection.db.collections();
  for (const col of collections) {
    const res = await col.deleteMany({});
    console.log(`🧹 Cleared ${col.collectionName}: ${res.deletedCount} doc(s)`);
  }

  // 2. Hash shared password
  const rounds = Number(process.env.SALT) || 10;
  const salt = await bcrypt.genSalt(rounds);
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, salt);

  // 3. Seed Positions
  const createdPositions = await Position.insertMany(POSITIONS);
  const posByName = new Map(createdPositions.map((p) => [p.name, p]));
  console.log(`📌 Seeded ${createdPositions.length} positions`);

  // 4. Seed Departments
  const createdDepartments = await Department.insertMany(DEPARTMENTS);
  const deptByCode = new Map(createdDepartments.map((d) => [d.code, d]));
  console.log(`🏢 Seeded ${createdDepartments.length} departments`);

  // 5. Seed Venues
  const createdVenues = await Venue.insertMany(VENUES);
  console.log(`🚪 Seeded ${createdVenues.length} venues`);

  // 6. Seed Users & link Department.hod
  let userCount = 0;
  for (const u of USERS_SEED) {
    const pos = posByName.get(u.positionName);
    const dept = deptByCode.get(u.deptCode);
    const first = u.firstName.trim().toLowerCase();
    const deptCode = u.deptCode.trim().toLowerCase();
    const email = `${first}.${deptCode}23@bitsathy.ac.in`;

    const createdUser = await User.create({
      firstName: u.firstName,
      lastName: u.lastName,
      email,
      passwordHash,
      facultyId: u.facultyId,
      phone: u.phone,
      department: dept._id,
      position: pos._id,
      role: pos.name,
      isAdmin: Boolean(pos.permissions?.isAdmin),
      canApproveMeetings: Boolean(
        pos.permissions?.canApproveMeetings ||
          pos.permissions?.isHodLevel ||
          pos.name === 'Principal'
      ),
      isActive: true,
      presence: 'offline',
      inCall: false,
      tokenVersion: 0
    });

    if (pos.permissions?.isHodLevel) {
      dept.hod = createdUser._id;
      await dept.save();
    }

    userCount += 1;
    console.log(`👤 ${email} | role: ${pos.name} | dept: ${dept.code} | password: ${DEFAULT_PASSWORD}`);
  }

  console.log(`\n🎉 Done! Seeded ${userCount} users. Password for all accounts: ${DEFAULT_PASSWORD}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});