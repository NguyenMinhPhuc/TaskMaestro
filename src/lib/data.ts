
import type { User, Group } from './types';

// NOTE: This data is now only used for the initial database seeding.
// The live data will be read from Firestore.

export const initialUsers: Omit<User, 'email'>[] = [
    // Super Admin
    { id: "user-1", username: "admin", name: "Quản trị viên", avatar: "https://placehold.co/32x32.png", password: "password", role: "admin", groupIds: ['group-1', 'group-2', 'group-3'] },
    // Group Managers
    { id: "user-2", username: "manager1", name: "Quản lý Marketing", avatar: "https://placehold.co/32x32.png", password: "password", role: "manager", managedGroupIds: ['group-1'], groupIds: ['group-1'] },
    { id: "user-3", username: "manager2", name: "Quản lý Kỹ thuật", avatar: "https://placehold.co/32x32.png", password: "password", role: "manager", managedGroupIds: ['group-2'], groupIds: ['group-2'] },
    // Members
    { id: "user-4", username: "member1", name: "Thành viên 1", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-1'] },
    { id: "user-5", username: "member2", name: "Thành viên 2", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-2', 'group-3'] },
    { id: "user-6", username: "member3", name: "Thành viên 3", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-2'] },
];

export const demoUsers = initialUsers.map(u => ({ email: `${u.username}@example.com`, ...u }));


export const initialGroups: Group[] = [
  { id: 'group-1', name: 'Nhóm Marketing', userIds: ['user-1', 'user-2', 'user-4'] },
  { id: 'group-2', name: 'Nhóm Kỹ thuật', userIds: ['user-1', 'user-3', 'user-5', 'user-6'] },
  { id: 'group-3', name: 'Nhóm Thiết kế', userIds: ['user-1', 'user-5'] },
];
