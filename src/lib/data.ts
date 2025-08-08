
import type { User, Group } from './types';

// This data is now only used for the initial database seeding.

export const initialUsers: (Omit<User, 'id' | 'email'> & { password?: string })[] = [
    // Super Admin
    { username: "admin", name: "Quản trị viên", avatar: "https://placehold.co/32x32.png", password: "password", role: "admin", groupIds: ['group-1', 'group-2', 'group-3'] },
    // Group Managers
    { username: "manager1", name: "Quản lý Marketing", avatar: "https://placehold.co/32x32.png", password: "password", role: "manager", managedGroupIds: ['group-1'], groupIds: ['group-1'] },
    { username: "manager2", name: "Quản lý Kỹ thuật", avatar: "https://placehold.co/32x32.png", password: "password", role: "manager", managedGroupIds: ['group-2'], groupIds: ['group-2'] },
    // Members
    { username: "member1", name: "Thành viên 1", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-1'] },
    { username: "member2", name: "Thành viên 2", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-2', 'group-3'] },
    { username: "member3", name: "Thành viên 3", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-2'] },
];

export const initialGroups: Group[] = [
  { id: 'group-1', name: 'Nhóm Marketing', userIds: [] },
  { id: 'group-2', name: 'Nhóm Kỹ thuật', userIds: [] },
  { id: 'group-3', name: 'Nhóm Thiết kế', userIds: [] },
];
