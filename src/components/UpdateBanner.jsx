export default function UpdateBanner({ updateState }) {
  if (
    !updateState ||
    !["available", "downloading", "downloaded"].includes(updateState.status)
  ) {
    return null;
  }

  return (
    <div className="update-banner">
      <div>
        {updateState.status === "available" && (
          <span>Pembaruan fitur baru (v{updateState.version}) tersedia.</span>
        )}
        {updateState.status === "downloading" && (
          <span>
            Mengunduh pembaruan fitur... ({updateState.percent || 0}%)
          </span>
        )}
        {updateState.status === "downloaded" && (
          <span>
            Pembaruan v{updateState.version} siap dipasang. Data stok tetap
            aman.
          </span>
        )}
      </div>

      <div>
        {updateState.status === "available" && (
          <button
            type="button"
            className="btn-sm"
            onClick={() => window.warehouseAPI?.downloadUpdate()}
          >
            Unduh Sekarang
          </button>
        )}

        {updateState.status === "downloaded" && (
          <button
            type="button"
            className="btn-sm"
            style={{ backgroundColor: "#16A34A" }}
            onClick={() => window.warehouseAPI?.installUpdate()}
          >
            Pasang & Mulai Ulang
          </button>
        )}
      </div>
    </div>
  );
}
