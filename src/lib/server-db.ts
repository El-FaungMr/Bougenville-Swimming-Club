import { doc, setDoc } from "firebase/firestore";
import { getClientDb, isFirebaseConfigured } from "./firebase";
import { getAdminFirestore } from "./firebase-admin";
import { RegistrationRecord } from "./types";

function getAdminDb() {
  return getAdminFirestore();
}

/**
 * Menyimpan data pendaftaran baru ke Cloud Firestore.
 * Menggunakan Firebase Admin SDK (jika Service Account ada) atau Firebase Client SDK di server.
 * Tanpa menggunakan filesystem lokal sementara.
 */
export async function saveRegistration(
  record: RegistrationRecord
): Promise<{ success: boolean; storage: "firestore"; error?: string }> {
  try {
    const adminDb = getAdminDb();
    if (adminDb) {
      await adminDb.collection("registrations").doc(record.id).set(record);
      return { success: true, storage: "firestore" };
    }

    // Jika tanpa Admin SDK Service Account, gunakan Client SDK Firestore dengan kredensial project
    const clientDb = isFirebaseConfigured() ? getClientDb() : null;
    if (!clientDb) {
      throw new Error(
        "Koneksi Firebase belum terkonfigurasi. Pastikan NEXT_PUBLIC_FIREBASE_API_KEY dan NEXT_PUBLIC_FIREBASE_PROJECT_ID sudah diatur di Environment Variables."
      );
    }

    // Batas waktu agar permintaan tidak menggantung bila Firestore tidak dapat dijangkau
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        setDoc(doc(clientDb, "registrations", record.id), record),
        new Promise((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Waktu penyimpanan ke Cloud Firestore habis. Silakan coba kembali.")),
            15000
          );
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
    return { success: true, storage: "firestore" };
  } catch (error: any) {
    console.error("Error saving registration to Cloud Firestore:", error);
    return {
      success: false,
      storage: "firestore",
      error: error.message || "Gagal menyimpan pendaftaran ke Cloud Firestore.",
    };
  }
}

/**
 * Mengambil daftar pendaftaran (hanya untuk Admin API jika Service Account tersedia)
 */
export async function getAllRegistrations(): Promise<RegistrationRecord[]> {
  try {
    const adminDb = getAdminDb();
    if (adminDb) {
      const snapshot = await adminDb
        .collection("registrations")
        .orderBy("createdAt", "desc")
        .get();

      return snapshot.docs.map((d) => d.data() as RegistrationRecord);
    }

    return [];
  } catch (error) {
    console.error("Error fetching registrations in Admin API:", error);
    return [];
  }
}

/**
 * Mengambil satu pendaftaran berdasarkan ID (Admin SDK). Mengembalikan null jika
 * tidak ditemukan atau Admin SDK tidak tersedia. Dipakai untuk audit log (data sebelum perubahan).
 */
export async function getRegistrationById(id: string): Promise<RegistrationRecord | null> {
  try {
    const adminDb = getAdminDb();
    if (!adminDb) return null;
    const snap = await adminDb.collection("registrations").doc(id).get();
    return snap.exists ? (snap.data() as RegistrationRecord) : null;
  } catch (error) {
    console.error("Error fetching registration by id in Admin API:", error);
    return null;
  }
}

function normalizeName(name: string): string {
  return (name || "").trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Anti-double-submission (Fase 1): mencari pendaftaran dengan kombinasi
 * nomor WhatsApp + nama calon murid + program yang sama dalam jendela waktu tertentu.
 *
 * Query hanya memakai filter kesetaraan pada `parentWhatsapp` (single-field index otomatis),
 * lalu pencocokan nama, program, dan rentang waktu dilakukan di kode server —
 * sehingga TIDAK membutuhkan composite index Firestore baru.
 *
 * Membutuhkan Admin SDK (publik tidak boleh membaca koleksi registrations).
 * Jika Admin SDK tidak tersedia atau query gagal, mengembalikan `checked: false`
 * agar pendaftaran tetap bisa diproses (fail-open, tidak memutus sumber pendaftaran).
 */
export async function findRecentDuplicateRegistration(params: {
  parentWhatsapp: string;
  fullName: string;
  program: string;
  windowMs: number;
}): Promise<{ checked: boolean; record: RegistrationRecord | null }> {
  try {
    const adminDb = getAdminDb();
    if (!adminDb) return { checked: false, record: null };

    const snapshot = await adminDb
      .collection("registrations")
      .where("parentWhatsapp", "==", params.parentWhatsapp)
      .get();

    const since = Date.now() - params.windowMs;
    const targetName = normalizeName(params.fullName);

    const match = snapshot.docs
      .map((d) => d.data() as RegistrationRecord)
      .filter((r) => {
        const created = Date.parse(r.createdAt);
        return (
          r.program === params.program &&
          normalizeName(r.fullName) === targetName &&
          !isNaN(created) &&
          created >= since
        );
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];

    return { checked: true, record: match || null };
  } catch (error) {
    console.error("Error checking duplicate registration:", error);
    return { checked: false, record: null };
  }
}

/**
 * Memperbarui status / catatan pendaftaran oleh admin melalui backend
 */
export async function updateRegistrationById(
  id: string,
  updates: Partial<RegistrationRecord>
): Promise<boolean> {
  try {
    const adminDb = getAdminDb();
    if (adminDb) {
      const updatedData = {
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      await adminDb.collection("registrations").doc(id).update(updatedData);
      return true;
    }
    return false;
  } catch (error) {
    console.error("Error updating registration in Admin API:", error);
    return false;
  }
}

/**
 * Menghapus pendaftaran oleh admin melalui backend
 */
export async function deleteRegistrationById(id: string): Promise<boolean> {
  try {
    const adminDb = getAdminDb();
    if (adminDb) {
      await adminDb.collection("registrations").doc(id).delete();
      return true;
    }
    return false;
  } catch (error) {
    console.error("Error deleting registration in Admin API:", error);
    return false;
  }
}
