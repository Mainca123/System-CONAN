import React, { useEffect, useId, useState } from "react";
import { api } from "./api";

const empty = { provinceCode: "", wardCode: "", locality: "", detail: "" };

export function addressDraft(profile) {
  const details = profile?.addressDetails ? cleanDetails(profile.addressDetails) : empty;
  if (details.provinceCode && details.wardCode && details.detail) return details;
  return profile?.address ? { legacy: profile.address } : details;
}

function cleanDetails(draft) {
  return {
    provinceCode: draft.provinceCode?.trim() ?? "",
    wardCode: draft.wardCode?.trim() ?? "",
    locality: draft.locality?.trim() ?? "",
    detail: draft.detail?.trim() ?? "",
  };
}

export function addressPayload(draft, required = false) {
  if ("legacy" in draft) {
    const address = draft.legacy.trim();
    if ((required && !address) || address.length > 300) {
      throw new Error("Nhập địa chỉ giao hàng, tối đa 300 ký tự.");
    }
    return { address };
  }
  const details = cleanDetails(draft);
  if (!required && !Object.values(details).some(Boolean)) return { address: "" };
  if (!/^\d{2}$/.test(details.provinceCode) || !/^\d{5}$/.test(details.wardCode)) {
    throw new Error("Chọn tỉnh/thành phố và xã/phường giao hàng.");
  }
  if (!details.detail || details.detail.length > 150 || details.locality.length > 80) {
    throw new Error("Nhập địa chỉ chi tiết (tối đa 150 ký tự) và tên thôn/tổ dân phố nếu có (tối đa 80 ký tự).");
  }
  return { addressDetails: details };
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
  const wards = useOptions(value.provinceCode ? "addresses/provinces/" + encodeURIComponent(value.provinceCode) + "/wards" : null, revision);
  const localities = useOptions(value.wardCode ? "addresses/wards/" + encodeURIComponent(value.wardCode) + "/localities" : null, revision);
  const addressRequired = required || Object.values(cleanDetails(value)).some(Boolean);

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
  const savedProvince = value.provinceCode && (provinces.loading || provinces.failed);
  const savedWard = value.wardCode && (wards.loading || wards.failed);
  const provinceCode = selectedProvince || savedProvince ? value.provinceCode : "";
  const wardCode = (selectedWard || savedWard) && provinceCode ? value.wardCode : "";
  const { detail, locality } = cleanDetails(value);
  const preview = [detail, locality, selectedWard?.name, selectedProvince?.name].filter(Boolean).join(", ");
  const addressError = preview.length > 300 ? "Địa chỉ giao hàng tối đa 300 ký tự." : "";

  return (
    <div className="address-fields">
      <div className="address-field address-region">
        <label htmlFor={`${fieldId}-province`}>Tỉnh/thành phố</label>
        <select
          id={`${fieldId}-province`}
          value={provinceCode}
          onChange={(event) => update({ provinceCode: event.target.value, wardCode: "", locality: "" })}
          required={addressRequired}
        >
          <option value="">{provinces.loading ? "Đang tải tỉnh/thành…" : "Chọn tỉnh/thành phố"}</option>
          {savedProvince && <option value={value.provinceCode}>Tỉnh/thành đã lưu ({value.provinceCode})</option>}
          {provinces.items.map((province) => <option key={province.code} value={province.code}>{province.name}</option>)}
        </select>
      </div>
      <div className="address-field address-region">
        <label htmlFor={`${fieldId}-ward`}>Xã/phường/đặc khu</label>
        <select
          id={`${fieldId}-ward`}
          value={wardCode}
          onChange={(event) => update({ wardCode: event.target.value, locality: "" })}
          disabled={!provinceCode}
          required={addressRequired}
        >
          <option value="">{wards.loading ? "Đang tải xã/phường…" : "Chọn xã/phường/đặc khu"}</option>
          {savedWard && provinceCode && <option value={value.wardCode}>Xã/phường đã lưu ({value.wardCode})</option>}
          {wards.items.map((ward) => <option key={ward.code} value={ward.code}>{ward.name}</option>)}
        </select>
      </div>
      {(provinces.failed || wards.failed) && (
        <p role="alert">
          Chưa tải được danh mục địa chỉ.{" "}
          <button type="button" onClick={() => setRevision((n) => n + 1)}>Tải lại</button>
        </p>
      )}
      {wardCode && (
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
          ref={(field) => field?.setCustomValidity(addressError)}
          value={value.detail}
          onChange={(event) => update({ detail: event.target.value })}
          required={addressRequired}
          maxLength={150}
          autoComplete="street-address"
          placeholder="Số nhà, tên đường, ngõ/hẻm hoặc tòa nhà"
        />
      </label>
      {addressError && <p className="inline-error" role="alert">{addressError}</p>}
      {selectedProvince && selectedWard && detail && <p className="address-preview">{preview}</p>}
      {!required && addressRequired && (
        <button type="button" onClick={() => onChange(empty)}>Xóa địa chỉ</button>
      )}
      <small>Danh mục tỉnh, xã từ <a href="https://diachiviet.com/du-lieu-mo/" target="_blank" rel="noreferrer">Địa Chỉ Việt</a>.</small>
    </div>
  );
}
