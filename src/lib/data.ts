
import type { User, Project } from './types';

// This data is now only used for the initial database seeding.

export const initialUsers: (Omit<User, 'id' | 'email'> & { password?: string })[] = [
    // Super Admin
    { username: "admin", name: "Quản trị viên", avatar: "https://placehold.co/32x32.png", password: "password", role: "admin", projectIds: ['project-1', 'project-2', 'project-3'] },
    // Project Managers
    { username: "manager1", name: "Quản lý Marketing", avatar: "https://placehold.co/32x32.png", password: "password", role: "manager", managedProjectIds: ['project-1'], projectIds: ['project-1'] },
    { username: "manager2", name: "Quản lý Kỹ thuật", avatar: "https://placehold.co/32x32.png", password: "password", role: "manager", managedProjectIds: ['project-2'], projectIds: ['project-2'] },
    // Members
    { username: "member1", name: "Thành viên 1", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", projectIds: ['project-1'] },
    { username: "member2", name: "Thành viên 2", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", projectIds: ['project-2', 'project-3'] },
    { username: "member3", name: "Thành viên 3", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", projectIds: ['project-2'] },
];

export const initialProjects: Project[] = [
  { id: 'project-1', name: 'Dự án Marketing', userIds: [] },
  { id: 'project-2', name: 'Dự án Kỹ thuật', userIds: [] },
  { id: 'project-3', name: 'Dự án Thiết kế', userIds: [] },
];
