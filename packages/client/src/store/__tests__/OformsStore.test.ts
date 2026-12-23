import { describe, it, expect } from "vitest";

import type { TCatalogTemplate } from "SRC_DIR/components/TemplateGallery/utils/catalogMessage";

import OformsStore from "../OformsStore";

const formGallery = {
  domain: "https://templates.onlyoffice.com",
  path: "/dashboard/v2/api/oforms/",
  ext: ".pdf",
  uploadPath: "",
  uploadDomain: "",
  uploadExt: "",
};

const createStore = (isFormRoomRoot = false) =>
  new OformsStore({ formGallery }, { isFormRoomRoot });

describe("OformsStore", () => {
  it("takes the catalog address from the portal settings", () => {
    expect(createStore().catalogDomain).toBe(formGallery.domain);
  });

  it("serves forms inside a form room", () => {
    expect(createStore(true).isFormsOnlyGallery).toBe(true);
  });

  it("serves forms when opened to build a form space", () => {
    const store = createStore();

    expect(store.isFormsOnlyGallery).toBe(false);

    store.setCreateRoomFromTemplate(true);

    expect(store.isFormsOnlyGallery).toBe(true);
  });

  it("drops the form space mode when the gallery closes", () => {
    const store = createStore();

    store.setCreateRoomFromTemplate(true);
    store.setTemplateGalleryVisible(true);
    store.setTemplateGalleryVisible(false);

    expect(store.templateGalleryVisible).toBe(false);
    expect(store.createRoomFromTemplate).toBe(false);
  });

  it("keeps the form space mode while the gallery opens", () => {
    const store = createStore();

    store.setCreateRoomFromTemplate(true);
    store.setTemplateGalleryVisible(true);

    expect(store.createRoomFromTemplate).toBe(true);
  });

  it("holds the picked template and the one for a new room", () => {
    const store = createStore();
    const template: TCatalogTemplate = { url: "https://static-oforms.onlyoffice.com/files/en/pdf/7.pdf", title: "Invoice", ext: "pdf" };

    store.setGallerySelected(template);
    store.setFormTemplateForNewRoom({ url: "https://static-oforms.onlyoffice.com/files/en/pdf/7.pdf", title: "Invoice", extension: "pdf" });

    expect(store.gallerySelected).toEqual(template);
    expect(store.formTemplateForNewRoom).toEqual({
      url: "https://static-oforms.onlyoffice.com/files/en/pdf/7.pdf",
      title: "Invoice",
      extension: "pdf",
    });
  });
});
