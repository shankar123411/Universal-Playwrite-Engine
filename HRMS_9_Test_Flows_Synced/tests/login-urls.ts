// HRMS Central Configuration & Credentials
// Default: Online Staging Test Server (test3) used by HR
export const BASE_URL = process.env.BASE_URL || 'https://demo-hrms.example.com';

// Authentication URLs
export const ADMIN_LOGIN_URL = `${BASE_URL}/admin/login`;
export const BRANCH_LOGIN_URL = `${BASE_URL}/branch/login`;
export const AUDIT_LOGIN_URL = `${BASE_URL}/branch/login`;

// Organization & Master URLs
export const ADMIN_SYSTEM_SETTINGS_URL = `${BASE_URL}/admin/system-settings`;
export const ADMIN_COMPANIES_URL = `${BASE_URL}/admin/companies`;
export const ADMIN_BRANCHES_URL = `${BASE_URL}/admin/branches`;
export const ADMIN_DEPARTMENTS_URL = `${BASE_URL}/admin/departments`;
export const ADMIN_DESIGNATIONS_URL = `${BASE_URL}/admin/designations`;
export const ADMIN_EMPLOYEES_URL = `${BASE_URL}/admin/employees`;
export const ADMIN_ATTENDANCES_URL = `${BASE_URL}/admin/attendances`;
export const ADMIN_AUDIT_ATTENDANCES_URL = `${BASE_URL}/admin/audit-attendances`;
export const ADMIN_REPORTS_URL = `${BASE_URL}/admin/reports`;

// Branch Panel URLs
export const BRANCH_SYSTEM_SETTINGS_URL = `${BASE_URL}/branch/system-settings`;
export const BRANCH_ATTENDANCES_URL = `${BASE_URL}/branch/attendances`;
export const BRANCH_EMPLOYEES_URL = `${BASE_URL}/branch/employees`;
export const BRANCH_REPORTS_URL = `${BASE_URL}/branch/reports`;

// User Credentials
export const adminEmail = 'admin@admin.com';
export const adminPassword = 'admin@123';

export const auditEmail = 'hr@masterhrms.example';
export const auditPassword = 'hr@123';

export const branchNorthEmail = 'branch.north@masterhrms.example';
export const branchNorthPassword = 'DemoPass@123';

export const branchEmail = 'branch.south@masterhrms.example';
export const branchPassword = 'DemoPass@123';

// Organization Master Test Constants
export const testMasterData = {
  company: {
    name: 'Auto Test Company',
    address: '100 Innovation Park, Anna Salai, Chennai',
    phone: '044-23456789',
    email: 'info@autotestcompany.com',
    status: 'active'
  },
  branch: {
    name: 'Auto Test Branch',
    location: 'Chennai Main Tech Hub',
    email: 'autotest.branch@masterhrms.example',
    password: 'Branch@12345',
    bankName: 'HDFC Bank',
    accountNumber: '998877665544',
    ifsc: 'HDFC0001234',
    bankBranch: 'Anna Nagar'
  },
  department: {
    name: 'Auto IT Department',
    code: 'IT-AUTO-01'
  },
  designation: {
    name: 'Senior Automation QA Engineer',
    code: 'QA-AUTO-01',
    level: 1,
    description: 'Specialist in Automated System Testing and Playwright Suites'
  },
  employee: {
    code: 'EMP-AUTO-777',
    workingType: 'A',
    biometricCode: '777',
    firstName: 'Arjun',
    lastName: 'Automation',
    fatherName: 'Sundaram',
    email: 'arjun.demo@masterhrms.example',
    phone: '9876543210',
    gender: 'male',
    dob: '1995-05-15',
    doj: '2024-01-01',
    grossSalary: '45000'
  }
};

// Grace Time & OT Rules
export const gracePeriodMinutes = '10';
export const otMinimumMinutes = '10';
export const auditOutWaitingPeriodMinutes = '15';

// Minimum working hours
export const halfDayHours = '3.5';
export const fullDayHours = '6.5';
export const hdReportStartDate = '2026-09-01';
export const hdReportEndDate = '2026-09-01';
