import React, { useEffect, useId, useState } from "react";
import { api } from "./api";

const empty = { provinceCode: "", wardCode: "", locality: "", detail: "" };

export function addressDraft(profile) {
  if (profile?.addressDetails) return { ...empty, ...profile.addressDetails };
  return profile?.address ? { legacy: profile.address } : empty;
}

function hasDetails(draft) {
  return Object.values(draft).some((value) => value?.trim());
}

export function addressPayload(draft) {
  if ("legacy" in draft) return { address: draft.legacy };
  return hasDetails(draft) ? { addressDetails: draft } : { address: "" };
}

function useOptions(path, revision) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!path) return;
    let active = true;
    api(path).then(
      (items) => { if (active) setResult({ path, revision, items }); },
      () => { if (active) setResult({ path, revision, items: [], failed: true }); },
    );
    return () => { active = false; };
  }, [path, revision]);

  if (!path) return { items: [] };
  if (result?.path !== path || result.revision !== revision) return { items: [], loading: true };
  return result;
}

export default function AddressFields({ value, onChange, required = false }) {
  const fieldId = useId();
  const localitiesId = `${fieldId}-localities`;
  const localityHelpId = `${fieldId}-locality-help`;
  const [revision, setRevision] = useState(0);
  const legacy = "legacy" in value;
  const provinces = useOptions(legacy ? null : "addresses/provinces", revision);
  const wards = useOptions(value.provinceCode ? "addresses/provinces/" + value.provinceCode + "/wards" : null, revision);
  const localities = useOptions(value.wardCode ? "addresses/wards/" + value.wardCode + "/localities" : null, revision);
  const addressRequired = required || hasDetails(value);

  if (legacy) {
    return (
      <div className="address-fields">
        <label>
          Địa chỉ đã lưu
          <textarea
            value={value.legacy}
            onChange={(event) => onChange({ legacy: event.target.value })}
            required={required}
            maxLength={300}
            autoComplete="street-address"
          />
        </label>
        <button type="button" onClick={() => onChange(empty)}>Chọn lại tỉnh và xã/phường</button>
      </div>
    );
  }

  function update(changes) {
    onChange({ ...value, ...changes });
  }

  const selectedProvince = provinces.items.find((item) => item.code === value.provinceCode);
  const selectedWard = wards.items.find((item) => item.code === value.wardCode);
  const preview = [value.detail, value.locality, selectedWard?.name, selectedProvince?.name]
    .filter((part) => part?.trim()).join(", ");

  return (
    <div className="address-fields">
      <div className="address-field address-region">
        <label htmlFor={`${fieldId}-province`}>Tỉnh/thành phố</label>
        <select
          id={`${fieldId}-province`}
          value={value.provinceCode}
          onChange={(event) => update({ provinceCode: event.target.value, wardCode: "", locality: "" })}
          required={addressRequired}
        >
          <option value="">{provinces.loading ? "Đang tải tỉnh/thành…" : "Chọn tỉnh/thành phố"}</option>
          {provinces.items.map((province) => <option key={province.code} value={province.code}>{province.name}</option>)}
        </select>
      </div>
      <div className="address-field address-region">
        <label htmlFor={`${fieldId}-ward`}>Xã/phường/đặc khu</label>
        <select
          id={`${fieldId}-ward`}
          value={value.wardCode}
          onChange={(event) => update({ wardCode: event.target.value, locality: "" })}
          disabled={!value.provinceCode}
          required={addressRequired}
        >
          <option value="">{wards.loading ? "Đang tải xã/phường…" : "Chọn xã/phường/đặc khu"}</option>
          {wards.items.map((ward) => <option key={ward.code} value={ward.code}>{ward.name}</option>)}
        </select>
      </div>
      {(provinces.failed || wards.failed) && (
        <p role="alert">
          Chưa tải được danh mục địa chỉ.{" "}
          <button type="button" onClick={() => setRevision((n) => n + 1)}>Tải lại</button>
        </p>
      )}
      {value.wardCode && (
        <div className="address-field">
          <label htmlFor={`${fieldId}-locality`}>Thôn, ấp hoặc tổ dân phố</label>
          <input
            id={`${fieldId}-locality`}
            aria-describedby={localityHelpId}
            value={value.locality}
            list={localities.items.length ? localitiesId : undefined}
            onChange={(event) => update({ locality: event.target.value })}
            maxLength={80}
            placeholder="Chọn gợi ý hoặc nhập tên nếu có"
          />
          <datalist id={localitiesId}>
            {localities.items.map((name) => <option key={name} value={name} />)}
          </datalist>
          <small id={localityHelpId}>
            {localities.loading
              ? "Đang tải gợi ý. Bạn vẫn có thể nhập tên."
              : localities.items.length
                ? <>Gợi ý từ <a href="https://diachi.vuiz.net/api/docs" target="_blank" rel="noreferrer">VuiZ</a>. Bạn có thể nhập tên khác.</>
                : "Chưa có gợi ý. Nhập tên thôn, ấp hoặc tổ dân phố nếu có."}
          </small>
        </div>
      )}
      <label>
        Địa chỉ chi tiết
        <textarea
          value={value.detail}
          onChange={(event) => update({ detail: event.target.value })}
          required={addressRequired}
          maxLength={150}
          autoComplete="street-address"
          placeholder="Số nhà, tên đường, ngõ/hẻm hoặc tòa nhà"
        />
      </label>
      {selectedWard && value.detail.trim() && <p className="address-preview">{preview}</p>}
      {!required && addressRequired && (
        <button type="button" onClick={() => onChange(empty)}>Xóa địa chỉ</button>
      )}
      <small>Danh mục tỉnh, xã từ <a href="https://diachiviet.com/du-lieu-mo/" target="_blank" rel="noreferrer">Địa Chỉ Việt</a>.</small>
    </div>
  );
}
