// Adapter integrasi kontrak API F-1 & F-2 untuk modul F-3

const UUID_V7_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const F3_FALLBACK_IDENTITY = Object.freeze({
  accountId: "01929b4a-83a1-7d55-8b12-9f7c2e4a6b10",
  employeeId: "01929b4a-5f10-7a22-9d44-3c8f1b2e7a90",
  employeeNumber: "PEG-001",
  name: "Karyawan F3",
  roleCode: "karyawan",
  jobId: "01929b4a-6a11-7b33-8c11-4d9e2f3a8b11",
  jobTitle: "Staf Operasional",
  workStatus: "Karyawan",
  accountStatus: "aktif",
});

export function isValidUuidV7(value) {
  return typeof value === "string" && UUID_V7_REGEX.test(value.trim());
}

export function normalizeIdentity({ account = {}, sdm = {} } = {}) {
  const safeAccount = account && typeof account === "object" ? account : {};
  const safeSdm = sdm && typeof sdm === "object" ? sdm : {};

  const accountId = isValidUuidV7(safeAccount.akunId)
    ? safeAccount.akunId
    : F3_FALLBACK_IDENTITY.accountId;

  const employeeId = isValidUuidV7(safeSdm.employeeId)
    ? safeSdm.employeeId
    : isValidUuidV7(safeAccount.employeeId)
      ? safeAccount.employeeId
      : F3_FALLBACK_IDENTITY.employeeId;

  return {
    accountId,
    employeeId,
    employeeNumber: safeSdm.nomorPegawai ?? F3_FALLBACK_IDENTITY.employeeNumber,
    name: safeSdm.namaLengkap ?? safeAccount.nama ?? F3_FALLBACK_IDENTITY.name,
    roleCode: safeAccount.kodePeran ?? F3_FALLBACK_IDENTITY.roleCode,
    jobId: safeSdm.jabatanId ?? F3_FALLBACK_IDENTITY.jobId,
    jobTitle: safeSdm.namaJabatan ?? safeAccount.jabatan ?? F3_FALLBACK_IDENTITY.jobTitle,
    workStatus: safeSdm.statusKerja ?? F3_FALLBACK_IDENTITY.workStatus,
    accountStatus: safeAccount.status ?? F3_FALLBACK_IDENTITY.accountStatus,
  };
}

export async function fetchJsonWithAuth(url, token = "", options = {}) {
  const headers = {
    Accept: "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch (_) {
    payload = null;
  }

  if (!response.ok) {
    const error = new Error(
      payload?.message || payload?.error || `HTTP ${response.status}`
    );
    error.status = response.status;
    error.code = payload?.code || `HTTP_${response.status}`;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export async function loadF3UserContext({
  baseUrl = "",
  akunId = "",
  employeeId = "",
  token = "",
} = {}) {
  let accountData = {};
  let sdmData = {};

  if (isValidUuidV7(akunId)) {
    try {
      accountData = await fetchJsonWithAuth(
        `${baseUrl}/api/v1/identitas/akun/${akunId}`,
        token
      );
    } catch (err) {
      if (![400, 401, 403, 404].includes(err.status)) {
        throw err;
      }
    }
  }

  const resolvedEmployeeId = isValidUuidV7(employeeId)
    ? employeeId
    : accountData?.employeeId;

  if (isValidUuidV7(resolvedEmployeeId)) {
    try {
      sdmData = await fetchJsonWithAuth(
        `${baseUrl}/api/v1/referensi/sdm/${resolvedEmployeeId}`,
        token
      );
    } catch (err) {
      if (![400, 401, 403, 404].includes(err.status)) {
        throw err;
      }
    }
  }

  return normalizeIdentity({ account: accountData, sdm: sdmData });
}
