import React, { useEffect, useState } from "react";
import { api, money } from "./api";
import { BookPrice } from "./BookEditor";
import { compareText, Filter, Filters, matches, MissingRecord, Records, ResourceNotice } from "./OperationsPanels";
import { SubpageHeader, usePortalList, usePortalRoute } from "./PortalCommon";

const blankVolume = { volume: "", edition: "", price: "", quantity: "", salePercent: "0" };
const maxStock = 2147483647;

export function addVolume(id, value) {
  return api(`catalog/${encodeURIComponent(id)}/variants`, "POST", {
    volume: Number(value.volume), edition: value.edition.trim(), price: Number(value.price),
    quantity: Number(value.quantity), salePercent: Number(value.salePercent),
  });
}

export function VolumeFields({ value, set }) {
  return <div className="sku-fields">
    {[
      ["volume", "Số tập", 1, maxStock],
      ["edition", "Tên phiên bản"],
      ["price", "Giá niêm yết (₫)", 1, 100000000],
      ["quantity", "Số cuốn ban đầu", 0, maxStock],
      ["salePercent", "Mức giảm riêng (%)", 0, 90],
    ].map(([field, label, min, max]) => <label key={field}>{label}
      <input name={field} type={min == null ? "text" : "number"} min={min} max={max}
        maxLength={field === "edition" ? 80 : undefined} pattern={field === "edition" ? ".*\\S.*" : undefined}
        required value={value[field]} onChange={e => set({ ...value, [field]: e.target.value })} />
    </label>)}
    <small>Nhập 0 cuốn nếu phiên bản chưa có hàng.</small>
  </div>;
}

function VolumeForm({ book, resource, variant, draft, finish, crumbs }) {
  const { go, setDirty } = usePortalRoute();
  const [value, set] = useState(() => variant
    ? { delta: "0", price: variant.listPrice ?? variant.price, salePercent: variant.salePercent ?? 0 }
    : draft?.value || blankVolume);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(draft?.error || "");
  const blocked = busy || resource.loading || !!resource.error;
  const next = variant && value.delta !== "" ? variant.on_hand + Number(value.delta) : null;
  const held = variant?.held ?? 0;
  const invalid = variant && (next < held || next > maxStock);
  useEffect(() => {
    if (draft) setDirty(true);
  }, [draft, setDirty]);

  async function save(event) {
    event.preventDefault();
    if (blocked || invalid) return;
    setBusy(true);
    setError("");
    try {
      if (variant) {
        await api("catalog/stock/" + encodeURIComponent(variant.id), "POST", {
          delta: Number(value.delta), price: Number(value.price), salePercent: Number(value.salePercent),
          originalStock: variant.on_hand,
        });
      } else {
        await addVolume(book.id, value);
      }
      finish({ view: "volumes", id: book.id }, variant ? "Đã cập nhật giá và kho." : "Đã thêm phiên bản.");
    } catch (failure) {
      if (variant && failure.status === 409) {
        resource.reload();
        setError("Tồn kho đã thay đổi. Hãy kiểm tra số liệu mới và mức điều chỉnh trước khi lưu lại.");
      } else if (!variant && failure.status === 409) {
        setError("Tập và phiên bản này đã tồn tại. Vui lòng kiểm tra lại số tập và tên phiên bản.");
      } else {
        if (!failure.status) resource.reload();
        setError(failure.message);
      }
      setBusy(false);
    }
  }

  return <>
    <SubpageHeader title={variant ? "Điều chỉnh giá và kho" : "Thêm tập hoặc phiên bản"} crumbs={crumbs}
      backLabel="Quay lại danh sách tập" onBack={() => !busy && go({ view: "volumes", id: book.id })} />
    <ResourceNotice resource={resource} />
    <form className="panel ops-form" onSubmit={save} onChange={() => setDirty(true)}>
      {error && <p className="alert" role="alert">{error}</p>}
      <fieldset disabled={blocked}>
        {variant ? <>
          <h2>Tập {variant.volume} · {variant.edition}</h2>
          <p>Đang giữ cho đơn hàng <strong>{held}</strong> cuốn</p>
          <label>Số cuốn tăng hoặc giảm
            <input name="delta" type="number" required min={held - variant.on_hand} max={maxStock - variant.on_hand}
              aria-describedby="delta-help" value={value.delta} onChange={e => set({ ...value, delta: e.target.value })} />
          </label>
          <small id="delta-help">Nhập số dương để thêm, số âm để giảm, 0 nếu chỉ đổi giá</small>
          <p className="notice" aria-live="polite">Tồn kho hiện tại <strong>{variant.on_hand}</strong> → Sau điều chỉnh <strong>{next ?? "—"}</strong></p>
          {invalid && <p className="inline-error">Tồn kho sau điều chỉnh phải từ {held} đến {maxStock} cuốn.</p>}
          <label>Giá niêm yết (₫)
            <input name="price" type="number" required min="1" max="100000000" value={value.price}
              onChange={e => set({ ...value, price: e.target.value })} />
          </label>
          <label>Mức giảm riêng của phiên bản (%)
            <input name="salePercent" type="number" min="0" max="90" required value={value.salePercent}
              onChange={e => set({ ...value, salePercent: e.target.value })} />
          </label>
        </> : <VolumeFields value={value} set={set} />}
        <button type="submit" className="primary" disabled={invalid}>
          {busy ? "Đang lưu…" : variant ? "Lưu điều chỉnh" : "Lưu phiên bản"}
        </button>
      </fieldset>
    </form>
  </>;
}

export default function VolumeManagement({ book, resource, draft, finish }) {
  const { view, variant, go, back } = usePortalRoute();
  const list = usePortalList("volumes:" + book.id, { pageSize: 10 });
  const variants = book.variants || [];
  const selected = variants.find(v => String(v.id) === variant);
  const crumbs = [
    { label: "Bộ truyện và kho", onSelect: () => go({ view: "list" }) },
    { label: book.title, onSelect: () => go({ view: "detail", id: book.id }) },
  ];
  if (view === "adjust" && !selected) return <MissingRecord title="Điều chỉnh giá và kho" onBack={() => back()} resource={resource} />;
  if (view !== "volumes") return <VolumeForm key={view + variant} variant={view === "adjust" ? selected : null}
    book={book} resource={resource} draft={draft} finish={finish} crumbs={crumbs} />;

  const rows = variants.filter(v => matches(list.query, v.id, v.volume, v.edition, "Tập " + v.volume)
    && (!list.filters.availability || list.filters.availability === (v.available > 0 ? "Còn hàng" : "Hết hàng")))
    .sort((a, b) => a.volume - b.volume || compareText(a.edition, b.edition) || a.id - b.id);
  return <>
    <SubpageHeader title="Tập và tồn kho" crumbs={crumbs} onBack={() => back()}
      primary={{ label: "Thêm tập hoặc phiên bản", icon: "plus", onClick: () => go({ view: "add-volume", id: book.id }) }}
      secondary={<button type="button" onClick={() => go({ view: "edit", id: book.id })}>Chỉnh sửa thông tin sách</button>} />
    <Filters list={list} resource={resource} search="Tìm theo tập, phiên bản hoặc mã">
      <Filter list={list} field="availability" label="Tồn kho" options={["Còn hàng", "Hết hàng"]} />
    </Filters>
    <Records list={list} resource={resource} rows={rows} title="Tập và tồn kho"
      columns={["Tập và phiên bản", "Giá niêm yết", "Giá bán hiện tại", "Có trong kho", "Đang giữ cho đơn hàng", "Có thể bán", "Thao tác"]}
      cells={v => [<strong>Tập {v.volume} · {v.edition}</strong>, money(v.listPrice ?? v.price),
        <><BookPrice item={v} />{v.promotion?.name && <small>{v.promotion.name}</small>}</>,
        v.on_hand, v.held, <strong>{v.available}</strong>,
        <button type="button" disabled={resource.loading || !!resource.error} onClick={() => {
          list.rememberRow(v.id);
          go({ view: "adjust", id: book.id, variant: v.id });
        }}>Điều chỉnh giá và kho</button>]} />
  </>;
}
