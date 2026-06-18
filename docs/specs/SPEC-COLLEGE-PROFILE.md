# Specification — College Details & Student Profile Integration

## Overview
This specification details the schema extensions and user interface updates to support institutional branding and academic metadata capture. The system is customized for **Sir M. Visvesvaraya Institute of Technology (Sir MVIT)** affiliated with **Visvesvaraya Technological University (VTU)**.

---

## 1. Database Schema Extensions (Migration 011)

The `public.profiles` table is extended to include student registration and institutional affiliation details.

### Table Schema Updates

| Column Name | PostgreSQL Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| `first_name` | `TEXT` | None | Student's first name |
| `middle_name` | `TEXT` | None | Student's middle name (optional) |
| `last_name` | `TEXT` | None | Student's last name |
| `usn` | `TEXT` | `UNIQUE` | VTU University Seat Number (formatted like `1MV22CS001`) |
| `semester` | `TEXT` | None | Current semester (1 to 8) |
| `batch` | `TEXT` | None | Academic batch (e.g. `2022-2026`) |
| `course_year` | `TEXT` | None | Current academic year (e.g. `3rd Year`) |
| `mobile_number` | `TEXT` | None | Contact number |
| `college_name` | `TEXT` | Default: `'Sir M. Visvesvaraya Institute of Technology'` | Institute name |
| `university` | `TEXT` | Default: `'Visvesvaraya Technological University (VTU)'` | Affiliated university |

### Trigger and Synchronization Flow
The trigger function `public.handle_new_user()` is updated to map the registration metadata from Supabase Auth (`raw_user_meta_data`) into the profile table automatically on signup:
```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (
    id, 
    username, 
    full_name, 
    avatar_url, 
    role, 
    department_id,
    first_name,
    middle_name,
    last_name,
    usn,
    semester,
    batch,
    course_year,
    mobile_number,
    college_name,
    university
  )
  VALUES (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'full_name', 'Student Member'),
    new.raw_user_meta_data->>'avatar_url',
    coalesce(new.raw_user_meta_data->>'role', 'member')::user_role,
    (new.raw_user_meta_data->>'department_id')::uuid,
    new.raw_user_meta_data->>'first_name',
    new.raw_user_meta_data->>'middle_name',
    new.raw_user_meta_data->>'last_name',
    new.raw_user_meta_data->>'usn',
    new.raw_user_meta_data->>'semester',
    new.raw_user_meta_data->>'batch',
    new.raw_user_meta_data->>'course_year',
    new.raw_user_meta_data->>'mobile_number',
    coalesce(new.raw_user_meta_data->>'college_name', 'Sir M. Visvesvaraya Institute of Technology'),
    coalesce(new.raw_user_meta_data->>'university', 'Visvesvaraya Technological University (VTU)')
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 2. Front-End Integration

### A. Core Page Title (`index.html`)
The browser tab title is updated to represent the institutional portal:
- **Title**: `Sir MVIT - Student Idea Submission Portal`

### B. Sidebar Branding (`Sidebar.tsx`)
The primary system layout header is updated from generic placeholders to represent the college:
- **Header Label**: `Sir MVIT`
- **Sub-label**: `Idea Submission Portal`

### C. Dashboard Page Widget (`DashboardPage.tsx`)
A dedicated **Campus Information** card is embedded in the right sidebar below the Assets section:
- **Header**: `Campus Information`
- **Title**: `Sir M. Visvesvaraya Institute of Technology`
- **Subtitle**: `Affiliated to VTU | Approved by AICTE | Accredited by NAAC with 'A' Grade & NBA`
- **Address**: `Krishnadevaraya Nagar, Hunasamaranahalli, International Airport Road, Bangalore - 562157`
- **Contact Details**: 
  - Phone: `080-28467248, 080-28477024`
  - Email: `info@sirmvit.edu` (Mailto link)
  - Web: `www.sirmvit.edu` (External link)
- **Trust Banner**: `Founded in 1986` — Established by the Sri Krishnadevaraya Educational Trust on a sprawling 133-acre lush green campus.

### D. Profile Page Details (`ProfilePage.tsx`)
In the profile tab "About Profile", a new card **Academic & Institutional Details** is added to show the student's registered metadata:
- **USN**: Displays the verified USN.
- **Course Year & Semester**: Displays current course year and semester (e.g. `3rd Year · Sem 6`).
- **Batch**: Displays academic years (e.g. `2022-2026`).
- **Mobile Number**: Displays contact number.
- **College & University**: Displays Sir MVIT and VTU.
