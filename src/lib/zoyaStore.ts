import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  MemoryCategory,
  MemoryItem,
  NoteItem,
  ReminderItem,
  TaskItem,
  UserProfile,
  VoicePreset,
} from '../types';

const ALLOWED_VOICES: VoicePreset[] = [
  'Zephyr',
  'Kore',
  'Aoede',
  'Leda',
  'Callirrhoe',
  'Autonoe',
];

const ALLOWED_CATEGORIES: MemoryCategory[] = [
  'preference',
  'routine',
  'goal',
  'creator',
  'personal',
];

function cleanStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function getOrCreateProfile(
  uid: string,
  fallbackName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      ownerId: uid,
      displayName: cleanStr(fallbackName || 'Friend', 80) || 'Friend',
      memoryEnabled: true,
      voiceName: 'Zephyr',
      theme: 'dark',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateProfilePreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'memoryEnabled' | 'voiceName' | 'theme'>>
) {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof updates.displayName === 'string' && updates.displayName.trim()) {
    payload.displayName = cleanStr(updates.displayName, 80);
  }
  if (typeof updates.memoryEnabled === 'boolean') {
    payload.memoryEnabled = updates.memoryEnabled;
  }
  if (updates.voiceName && ALLOWED_VOICES.includes(updates.voiceName)) {
    payload.voiceName = updates.voiceName;
  }
  if (updates.theme === 'dark' || updates.theme === 'light') {
    payload.theme = updates.theme;
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Memories
export async function listMemories(uid: string): Promise<MemoryItem[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(
      collection(db, 'users', uid, 'memories'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MemoryItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addMemory(
  uid: string,
  content: string,
  category: MemoryCategory = 'preference'
): Promise<MemoryItem> {
  const id = makeSafeId('mem');
  const path = `users/${uid}/memories/${id}`;
  const safeContent = cleanStr(content, 500);
  const safeCategory: MemoryCategory = ALLOWED_CATEGORIES.includes(category)
    ? category
    : 'preference';
  if (!safeContent) throw new Error('Memory text cannot be empty.');
  const item = {
    ownerId: uid,
    content: safeContent,
    category: safeCategory,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'memories', id), item);
    return { id, ...item };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMemory(
  uid: string,
  memoryId: string,
  updates: { content?: string; category?: MemoryCategory; active?: boolean }
) {
  const path = `users/${uid}/memories/${memoryId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof updates.content === 'string') {
    const safe = cleanStr(updates.content, 500);
    if (!safe) throw new Error('Memory text cannot be empty.');
    payload.content = safe;
  }
  if (updates.category && ALLOWED_CATEGORIES.includes(updates.category)) {
    payload.category = updates.category;
  }
  if (typeof updates.active === 'boolean') {
    payload.active = updates.active;
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMemory(uid: string, memoryId: string) {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Notes
export async function listNotes(uid: string): Promise<NoteItem[]> {
  const path = `users/${uid}/notes`;
  try {
    const q = query(
      collection(db, 'users', uid, 'notes'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NoteItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addNote(uid: string, title: string, body: string): Promise<NoteItem> {
  const id = makeSafeId('note');
  const path = `users/${uid}/notes/${id}`;
  const safeTitle = cleanStr(title, 120) || 'Untitled Note';
  const safeBody = cleanStr(body, 4000);
  const item = {
    ownerId: uid,
    title: safeTitle,
    body: safeBody,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'notes', id), item);
    return { id, ...item };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateNote(
  uid: string,
  noteId: string,
  title: string,
  body: string
) {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notes', noteId), {
      title: cleanStr(title, 120) || 'Untitled Note',
      body: cleanStr(body, 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteNote(uid: string, noteId: string) {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Tasks
export async function listTasks(uid: string): Promise<TaskItem[]> {
  const path = `users/${uid}/tasks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'tasks'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addTask(
  uid: string,
  title: string,
  priority: 'low' | 'medium' | 'high' = 'medium',
  dueDate = ''
): Promise<TaskItem> {
  const id = makeSafeId('task');
  const path = `users/${uid}/tasks/${id}`;
  const safeTitle = cleanStr(title, 200);
  if (!safeTitle) throw new Error('Task title cannot be empty.');
  const safePriority = ['low', 'medium', 'high'].includes(priority) ? priority : 'medium';
  const item = {
    ownerId: uid,
    title: safeTitle,
    priority: safePriority,
    completed: false,
    dueDate: cleanStr(dueDate, 32),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', id), item);
    return { id, ...item };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleTask(uid: string, taskId: string, completed: boolean) {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTask(uid: string, taskId: string) {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Reminders
export async function listReminders(uid: string): Promise<ReminderItem[]> {
  const path = `users/${uid}/reminders`;
  try {
    const q = query(
      collection(db, 'users', uid, 'reminders'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReminderItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addReminder(
  uid: string,
  title: string,
  scheduledAt: string,
  notes = ''
): Promise<ReminderItem> {
  const id = makeSafeId('rem');
  const path = `users/${uid}/reminders/${id}`;
  const safeTitle = cleanStr(title, 200);
  const safeScheduled = cleanStr(scheduledAt, 40);
  if (!safeTitle || safeScheduled.length < 10) {
    throw new Error('Reminder requires a title and valid date/time.');
  }
  const item = {
    ownerId: uid,
    title: safeTitle,
    notes: cleanStr(notes, 600),
    scheduledAt: safeScheduled,
    status: 'scheduled' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'reminders', id), item);
    return { id, ...item };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateReminderStatus(
  uid: string,
  reminderId: string,
  status: 'scheduled' | 'triggered' | 'completed'
) {
  const path = `users/${uid}/reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reminders', reminderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteReminder(uid: string, reminderId: string) {
  const path = `users/${uid}/reminders/${reminderId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reminders', reminderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Conversation History (only saved when memoryEnabled is true)
export async function saveMessage(
  uid: string,
  role: 'user' | 'assistant',
  text: string,
  source: 'voice' | 'text'
) {
  const safeText = cleanStr(text, 4000);
  if (!safeText) return;
  const id = makeSafeId('msg');
  const path = `users/${uid}/messages/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'messages', id), {
      ownerId: uid,
      role,
      text: safeText,
      source,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export interface SavedMessageRecord {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  text: string;
  source: 'voice' | 'text';
  createdAt?: { toDate?: () => Date } | unknown;
}

export async function listMessages(uid: string): Promise<SavedMessageRecord[]> {
  const path = `users/${uid}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SavedMessageRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function clearMessages(uid: string) {
  const path = `users/${uid}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'messages'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllUserData(uid: string) {
  const subcollections = ['memories', 'notes', 'tasks', 'reminders', 'messages'];
  try {
    for (const sub of subcollections) {
      const q = query(
        collection(db, 'users', uid, sub),
        where('ownerId', '==', uid),
        limit(100)
      );
      const snap = await getDocs(q);
      if (snap.empty) continue;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/*`);
  }
}
