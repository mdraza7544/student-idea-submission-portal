# Specification: Authentication & Authorization Flow

This document details the architecture, schemas, and security measures governing user authentication and role-gated access in the Portal application.

---

## 1. Context & Lifecycle Architecture

Authentication is bootstrapped using a dedicated React Context provider (`AuthProvider` inside `src/contexts/AuthContext.tsx`). The lifecycle behaves as follows:

```mermaid
sequenceDiagram
    participant User
    participant AuthProvider
    participant Supabase Auth
    participant Profiles Table
    
    User->>AuthProvider: Mounts App
    AuthProvider->>Supabase Auth: getSession()
    alt Session Active
        Supabase Auth-->>AuthProvider: Return User Details
        AuthProvider->>Profiles Table: Fetch Profile by UID
        Profiles Table-->>AuthProvider: Return profile data
        AuthProvider->>AuthProvider: Set state loading=false
    else Session Inactive
        Supabase Auth-->>AuthProvider: Return null
        AuthProvider->>AuthProvider: Set state loading=false
    end
    AuthProvider->>Supabase Auth: onAuthStateChange() listener
```

### Registration & Verification Lifecycle

When a new user signs up:
1. They submit the signup form on the frontend.
2. The client calls `supabase.auth.signUp()` with their credentials and metadata.
3. Supabase Auth registers the user and automatically dispatches a verification confirmation email containing a secret link.
4. The client UI displays an instruction telling the user to click the verification link in their email.
5. Once clicked, the user's account is verified and marked active in the database.

```mermaid
sequenceDiagram
    participant Student as User (UI)
    participant App as AuthPage Client
    participant Supabase as Supabase Auth
    participant Email as Email Provider
    
    Student->>App: Submits Form (Email, Password, Profile Info)
    App->>Supabase: signUp({ email, password, metadata })
    Supabase->>Email: Sends confirmation link to student's email
    Supabase-->>App: Returns signup confirmation state (Session: null)
    App->>Student: Displays success notification (check email)
    Student->>Email: Clicks link
    Email->>Supabase: Verifies token
    Supabase->>App: Triggers onAuthStateChange (SIGNED_IN)
    App->>Student: Redirects to Dashboard
```

---

## 2. API Schema Validation (Zod)

Forms validation in the Auth interface utilizes strict Zod schemas to ensure type-safe payload transmission:

### Sign In Schema
```typescript
const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
```

### Sign Up Schema
```typescript
const signUpSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  middleName: z.string().optional(),
  lastName: z.string().min(1, 'Last name must be at least 1 character'),
  username: z.string().min(3, 'Username must be at least 3 characters').regex(/^[a-zA-Z0-9_]+$/, 'Alphanumeric and underscores only'),
  usn: z.string().min(3, 'USN must be at least 3 characters').regex(/^[1-9][a-zA-Z]{2}\d{2}[a-zA-Z]{2}\d{3}$/, 'Please enter a valid VTU USN (e.g. 1MV22CS001)'),
  departmentId: z.string().uuid('Please select a department'),
  semester: z.string().min(1, 'Please select a semester'),
  batch: z.string().min(9, 'Please select both start and end years for the batch'),
  courseYear: z.string().min(1, 'Please select a course year'),
  mobileNumber: z.string().min(10, 'Mobile number must be at least 10 digits').regex(/^\+?\d{10,12}$/, 'Please enter a valid mobile number'),
  collegeName: z.string().default('Sir M. Visvesvaraya Institute of Technology'),
  university: z.string().default('Visvesvaraya Technological University (VTU)'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});
```

---

## 3. Context API Interface

The `useAuth()` hook provides child components with access to the authenticated user's session:

```typescript
interface AuthContextType {
  user: User | null;         // Supabase Auth record
  profile: Profile | null;   // database profile record
  loading: boolean;          // true during bootstrapping or updates
  isAdmin: boolean;          // computed helper: hod or super_admin
  isHod: boolean;            // computed helper: profile.role === 'hod'
  isSuperAdmin: boolean;     // computed helper: profile.role === 'super_admin'
  departmentId: string | null;
  signOut: () => Promise<void>;
}
```

---

## 4. Protected Routing Architecture

Role gating is managed via React Router v6 `<Outlet />` wrappers to encapsulate route sub-trees:

### Standard Protected Route (`ProtectedRoute`)
* **Purpose**: Prevents anonymous access to internal workspaces.
* **Flow**:
  1. If `loading` is true: Renders animated skeletal spinner.
  2. If `user` is null: Redirects immediately to `/auth`.
  3. If authenticated: Mounts child elements.

### Department Admin Gated Route (`AdminRoute`)
* **Purpose**: Restricts administrative modules to users possessing `profile.role === 'hod'` or `super_admin`.
* **Flow**:
  1. If `loading` is true: Renders spinner.
  2. If `user` is null: Redirects to `/auth`.
  3. If `isAdmin` is false: Logs warning, redirects to `/`.
  4. If approved: Mounts the admin layout.

### Super Admin Route (`SuperAdminRoute`)
* **Purpose**: Secures global configuration and cross-department features for users with `super_admin`.
* **Flow**:
  1. If `loading` is true: Renders spinner.
  2. If `user` is null: Redirects to `/auth`.
  3. If `isSuperAdmin` is false: Logs warning, redirects to `/`.
  4. If approved: Mounts the super admin layout.

---

## 5. Security Measures

1. **Password Encyrption & Transmission**: Handled entirely inside Supabase Auth using native industry-standard cryptographic hashing and JSON Web Tokens (JWT).
2. **Account Enumeration Defense**: The Forgot Password module handles requests asynchronously. It returns a generic success notice to the frontend regardless of whether the email exists in our records, neutralizing brute-force probing.
3. **Session Persistence**: Sessions are cached within local storage (`localStorage`) by the Supabase client, permitting full state preservation across browser refreshes.
