// Video tải lên từ máy quá lớn cho localStorage nên cất trong IndexedDB của trình duyệt.
// Bản demo: chưa gửi lên backend, máy khác không xem được.
export const LOCAL_PREFIX = 'local:';

const STORE = 'videos';

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('demo-videos', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      // Chờ giao dịch xong hẳn mới coi là đã lưu; hết chỗ thì giao dịch bị hủy.
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

/** Lưu file và trả về liên kết dạng 'local:<mã>'. */
export async function saveVideo(file: Blob): Promise<string> {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  await run('readwrite', (s) => s.put(file, id));
  return LOCAL_PREFIX + id;
}

export function loadVideo(url: string): Promise<Blob | undefined> {
  return run('readonly', (s) => s.get(url.slice(LOCAL_PREFIX.length)));
}

export function deleteVideo(url: string): Promise<undefined> {
  return run('readwrite', (s) => s.delete(url.slice(LOCAL_PREFIX.length)));
}
