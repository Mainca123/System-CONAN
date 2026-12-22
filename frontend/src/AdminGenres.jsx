import React from "react";
import { api } from "./api";
import { useResource } from "./useResource";
import { StatusBadge, usePortalList, usePortalRoute } from "./PortalCommon";
import { formatNumber, formatPortalDate } from "./portalLabels";
import { AdminForm, AdminList, ChildHeader, Details, RecordView, matches, useAdminAction } from "./Admin";

const statusLabel = row => (row.active ? "Đang hiển thị" : "Đã ẩn");
const badge = row => <StatusBadge tone={row.active ? "success" : "neutral"}>{statusLabel(row)}</StatusBadge>;
const genrePath = id => "catalog/genres/" + encodeURIComponent(id);

function GenreDetail({ row, reload, reloadCatalog }) {
  const { go } = usePortalRoute();
  const { busy, feedback, ask } = useAdminAction();
  const toggleLabel = row.active ? "Ẩn thể loại" : "Hiển thị lại";
  const inUse = Number(row.bookCount || 0) > 0;

  return <>
    <ChildHeader title="Chi tiết thể loại" />
    <section className="portal-card">
      <Details fields={{
        "Tên thể loại": row.name,
        "Mô tả": row.description || "Chưa có mô tả",
        "Trạng thái": badge(row),
        "Số bộ truyện đang dùng": formatNumber(row.bookCount ?? 0),
        "Ngày tạo": formatPortalDate(row.createdAt),
        "Cập nhật gần nhất": formatPortalDate(row.updatedAt),
      }} />
      {inUse && (
        <p className="field-hint">
          Thể loại này đang được sử dụng bởi {formatNumber(row.bookCount)} bộ truyện nên không thể xóa. Bạn có thể đổi tên hoặc tạm ẩn khỏi danh sách chọn mới.
        </p>
      )}
      <div className="admin-actions">
        <button className="primary" disabled={busy} onClick={() => go({ view: "edit", id: row.id })}>
          Chỉnh sửa
        </button>
        <button
          disabled={busy}
          onClick={() => ask({
            title: toggleLabel + "?",
            confirmLabel: toggleLabel,
            message: row.active
              ? `Thể loại “${row.name}” sẽ bị ẩn khỏi danh sách chọn khi tạo sách mới. Các bộ truyện hiện có vẫn giữ nguyên thể loại này.`
              : `Thể loại “${row.name}” sẽ xuất hiện trở lại trong danh sách chọn khi tạo hoặc sửa sách.`,
            write: async () => {
              await api(genrePath(row.id) + "/active", "PATCH", { active: !row.active });
              return {
                message: row.active ? "Đã ẩn thể loại." : "Đã hiển thị lại thể loại.",
                reload,
              };
            },
          })}
        >
          {toggleLabel}
        </button>
        <button
          className="danger"
          disabled={busy || inUse}
          onClick={() => ask({
            title: "Xóa thể loại?",
            confirmLabel: "Xóa thể loại",
            danger: true,
            message: `Bạn có chắc muốn xóa vĩnh viễn thể loại “${row.name}”? Thao tác này không thể hoàn tác.`,
            write: async () => {
              await api(genrePath(row.id), "DELETE");
              reloadCatalog?.();
              return {
                message: `Đã xóa thể loại “${row.name}”.`,
                reload,
                target: { view: "list" },
              };
            },
          })}
        >
          Xóa thể loại
        </button>
      </div>
      {feedback}
    </section>
  </>;
}

function GenreForm({ row, reload, reloadCatalog }) {
  const create = !row;
  const title = create ? "Thêm thể loại" : "Chỉnh sửa thể loại";
  const inUse = Number(row?.bookCount || 0) > 0;

  async function save({ name, description }) {
    const trimmedName = (name || "").trim();
    if (!trimmedName || trimmedName.length > 80) {
      throw new Error("Vui lòng nhập tên thể loại từ 1 đến 80 ký tự.");
    }
    const trimmedDesc = (description || "").trim();
    if (trimmedDesc.length > 300) {
      throw new Error("Mô tả thể loại tối đa 300 ký tự.");
    }
    const body = { name: trimmedName, description: trimmedDesc || null };
    const saved = create
      ? await api("catalog/genres", "POST", body)
      : await api(genrePath(row.id), "PUT", body);
    if (!create && trimmedName !== row.name) reloadCatalog?.();
    return {
      target: { view: "detail", id: saved.id },
      reload,
      message: create ? `Đã thêm thể loại “${saved.name}”.` : "Đã cập nhật thể loại.",
    };
  }

  return (
    <AdminForm
      title={title}
      description={
        inUse
          ? `Đổi tên thể loại sẽ tự động cập nhật cho toàn bộ ${formatNumber(row.bookCount)} bộ truyện đang dùng thể loại này.`
          : "Thể loại hiển thị sẽ xuất hiện trong danh sách chọn khi tạo hoặc chỉnh sửa bộ truyện."
      }
      submit={create ? "Tạo thể loại" : "Lưu thay đổi"}
      save={save}
    >
      <label>
        Tên thể loại
        <input name="name" required maxLength={80} pattern=".*\S.*" defaultValue={row?.name || ""} placeholder="Ví dụ: Trinh thám, Hành động…" />
      </label>
      <label>
        Mô tả ngắn (tùy chọn)
        <textarea name="description" rows={3} maxLength={300} defaultValue={row?.description || ""} placeholder="Giới thiệu ngắn về thể loại truyện này…" />
      </label>
    </AdminForm>
  );
}

export default function AdminGenres({ catalog }) {
  const { view, userId } = usePortalRoute();
  const genres = useResource("catalog/genres/admin", 0, userId);
  const list = usePortalList("genres");
  const { state } = list.filters;

  if (view === "list") {
    return (
      <AdminList
        title="Thể loại truyện"
        description="Quản lý danh mục thể loại chuẩn dùng cho kệ truyện, bộ lọc và khuyến mãi."
        create="Thêm thể loại"
        edit
        resource={genres}
        list={list}
        search="Tìm theo tên hoặc mô tả"
        filters={[["state", "Trạng thái", null, ["Đang hiển thị", "Đã ẩn"]]]}
        rows={(genres.data || [])
          .filter(row => matches(list.query, row.name, row.description) && (!state || statusLabel(row) === state))
          .sort((a, b) => a.name.localeCompare(b.name, "vi") || a.id - b.id)}
        columns={{
          "Tên thể loại": row => <strong>{row.name}</strong>,
          "Mô tả": row => row.description || <span className="muted">Chưa có mô tả</span>,
          "Số bộ truyện": row => formatNumber(row.bookCount ?? 0),
          "Trạng thái": badge,
        }}
        empty="Chưa có thể loại nào."
      />
    );
  }

  return (
    <RecordView resource={genres}>
      {row => view === "detail"
        ? <GenreDetail row={row} reload={genres.reload} reloadCatalog={catalog?.reload} />
        : <GenreForm row={row} reload={genres.reload} reloadCatalog={catalog?.reload} />}
    </RecordView>
  );
}
