import React from "react";
import htmlToMaterialUiParser from "./utils/htmlToMaterialUiParser";

import {
  Paragraph,
  ULComponent,
  OLComponent,
  CustomLink,
  Figure,
  Heading,
  Strong,
  Italic,
  Underline,
  Img,
  BlockQuote,
  LineBreak,
  Video,
  Audio,
  Source,
  AccordionSection,
  Iframe,
} from "./utils/ContentComponentFactory";

import DocumentSearchModel from "./documentSearch/DocumentSearchModel";
import { hfetch } from "../../utils/FetchWrapper";

/**
 * @summary  DocumentHandler model that doesn't do much.
 * @description This model exposes only one method, getMap(),
 * so it does not do anything crucial. But you can see it
 * as an example of how a plugin can be separated in different
 * components.
 *
 * @class DocumentHandlerModel
 */

export default class DocumentHandlerModel {
  internalId = 0;

  constructor(settings) {
    this.mapServiceUrl =
      settings.app.config.appConfig.proxy +
      settings.app.config.appConfig.mapserviceBase;
    this.settings = settings;
    this.app = settings.app;
    this.allDocuments = [];
    this.chaptersMatchSearch = [];
    this.chapterInfo = [];
    this.chapterNumber = 0;
    this.localObserver = settings.localObserver;
    this.options = settings.options;
    // API v3 serves the map's documents under /public/maps/:map/documenthandler,
    // older APIs under /informative. Same check as the config fetch in index.jsx.
    this.isApiV3 =
      settings.app.config.appConfig.mapserviceBase?.includes("/api/v3") ===
      true;
  }

  /**
   * @summary URL of the endpoint that serves documents, without trailing slash.
   * @param {string} action "load" or "loadall"
   * @memberof DocumentHandlerModel
   */
  getDocumentsEndpoint(action) {
    const map = encodeURIComponent(this.app.config.activeMap);
    if (this.isApiV3) {
      return `${this.mapServiceUrl}/public/maps/${map}/documenthandler/${action}`;
    }
    return action === "loadall"
      ? `${this.mapServiceUrl}/informative/loadall/${map}`
      : `${this.mapServiceUrl}/informative/load`;
  }

  init = () => {
    return this.getAllDocumentsContainedInMenu()
      .then((allDocuments) => {
        this.allDocuments = allDocuments;
        this.documentSearchmodel = new DocumentSearchModel({
          allDocuments: allDocuments,
          globalSearchModel: this.app.searchModel,
          app: this.app,
          localObserver: this.localObserver,
        });
        this.settings.resolveSearchInterface(
          this.documentSearchmodel.implementSearchInterface()
        );
      })
      .then(() => {
        return this;
      });
  };

  warnNoCustomThemeUrl = () => {
    console.warn(
      "Could not find valid url for custom theme in documenthandler, check customThemeUrl"
    );
  };

  fetchCustomThemeJson = () => {
    if (!this.options.customThemeUrl) {
      this.warnNoCustomThemeUrl();
      return Promise.resolve("");
    }
    return hfetch(this.options.customThemeUrl)
      .then((res) => {
        return res.json();
      })
      .catch(() => {
        this.warnNoCustomThemeUrl();
        return null;
      });
  };

  flattenMenu = (menuItems) => {
    return menuItems.reduce((menu, menuItem) => {
      if (menuItem.menu && menuItem.menu.length > 0) {
        menu = [...menu, ...this.flattenMenu(menuItem.menu)];
      }
      return [...menu, menuItem];
    }, []);
  };

  getAllDocumentsContainedInMenu() {
    return new Promise((resolve, reject) => {
      if (this.allDocuments.length > 0) {
        resolve(this.allDocuments);
        return;
      }

      if (this.options.consolidateDocumentLoading === true) {
        this.fetchConsolidatedDocuments()
          .then((documents) => {
            resolve(documents);
          })
          .catch((err) => {
            console.warn(
              `Consolidated document loading failed (${
                err instanceof Error ? err.message : err
              }). Falling back to loading the documents one by one.`
            );
            this.loadDocumentsIndividually()
              .then((documents) => {
                resolve(documents);
              })
              .catch((fallbackErr) => {
                reject(fallbackErr);
              });
          });
        return;
      }

      this.loadDocumentsIndividually()
        .then((documents) => {
          resolve(documents);
        })
        .catch((err) => {
          reject(err);
        });
    });
  }

  loadDocumentsIndividually() {
    const menuItemsWithDocumentConnection = this.flattenMenu(
      this.settings.menu
    ).filter((menuItem) => {
      return menuItem.document;
    });

    return Promise.all(
      menuItemsWithDocumentConnection.map((menuItem) => {
        return this.fetchJsonDocument(menuItem.folder, menuItem.document).then(
          (doc) => {
            return this.decorateDocument(doc, menuItem, menuItem.document);
          }
        );
      })
    );
  }

  /**
   * @summary Loads all documents of the active map in a single request.
   * @description Used when the map's documenthandler tool has the option
   * "consolidateDocumentLoading" enabled. The backend reads the map config
   * and decides which documents to include in its response.
   *
   * @memberof DocumentHandlerModel
   */
  async fetchConsolidatedDocuments() {
    const response = await hfetch(this.getDocumentsEndpoint("loadall"));
    if (!response.ok) {
      throw new Error(`Received status ${response.status}`);
    }

    const data = await response.json();
    if (!data || !Array.isArray(data.documents)) {
      throw new Error(
        "Unexpected response from the consolidated document endpoint"
      );
    }

    // Find the menu item that each document was referenced from, so that we can
    // attach the menu-item specific settings (color, menu item id, etc.) to it.
    const menuItemsWithDocumentConnection = this.flattenMenu(
      this.settings.menu
    ).filter((menuItem) => {
      return menuItem.document;
    });

    return data.documents.map((docEntry) => {
      const menuItem =
        menuItemsWithDocumentConnection.find(
          (m) =>
            (m.folder || "") === docEntry.folder && m.document === docEntry.name
        ) || {};

      // A document that failed to load comes back as `document: null` with a
      // structured `error` object. Turn it into an "error document" so the rest
      // of the plugin keeps working and the viewer can show the failure.
      if (docEntry.document == null && docEntry.error) {
        console.warn(
          `Document "${docEntry.name}" failed to load: ` +
            `[${docEntry.error.code}] ${docEntry.error.message}`
        );
        return this.decorateErrorDocument(menuItem, docEntry, docEntry.error);
      }

      return this.decorateDocument(docEntry.document, menuItem, docEntry.name);
    });
  }

  /**
   * @summary Builds the same document object shape as decorateDocument for a
   * document that could not be loaded via consolidated loading, adding the
   * server-provided error under `loadError`.
   *
   * @memberof DocumentHandlerModel
   */
  decorateErrorDocument(menuItem, docEntry, error) {
    return {
      title: docEntry.name,
      chapters: [],
      documentColor:
        typeof menuItem.color === "string"
          ? menuItem.color.trim()
          : menuItem.color,
      documentFileName: docEntry.name,
      documentTitle: docEntry.name,
      menuItemId: menuItem.id,
      loadError: {
        code: error.code,
        message: error.message,
      },
    };
  }

  decorateDocument(doc, menuItem, documentFileName) {
    if (!doc.title) {
      console.warn(`The document ${documentFileName} is missing a title`);
    }

    this.internalId = 0;
    (doc.chapters || []).forEach((chapter) => {
      this.setParentChapter(chapter, undefined);
      this.setInternalId(chapter);
      this.setScrollReferences(chapter);
      this.appendComponentsToChapter(chapter);
      this.internalId = this.internalId + 1;
    });

    return {
      ...doc,
      documentColor:
        typeof menuItem.color === "string"
          ? menuItem.color.trim()
          : menuItem.color,
      documentFileName: documentFileName,
      documentTitle: doc.title,
      menuItemId: menuItem.id,
    };
  }

  getDocuments(fileNames) {
    let documents = [];
    fileNames.forEach((fileName) => {
      let document = this.allDocuments.find(
        (document) => document.documentFileName === fileName
      );
      documents = [...documents, document];
    });

    return documents;
  }

  getAllChapterInfo() {
    if (this.chapterInfo.length === 0) {
      this.allDocuments.forEach((document, _index) => {
        document.chapters.forEach((mainChapter) => {
          this.setChapterInfo(
            mainChapter,
            0,
            document.documentColor,
            document.documentFileName
          );
        });
      });
      this.mergeChapterInfo();
    }
    return this.chapterInfo;
  }

  getParentIdentifier(chapter) {
    if (chapter.parent) {
      if (chapter.parent.headerIdentifier) {
        return chapter.parent.headerIdentifier;
      }
      return this.getParentIdentifier(chapter.parent);
    }
  }

  setChapterInfo(chapter, level, color, documentFileName) {
    let getParentIdentifier = this.getParentIdentifier(chapter);
    let chapterInfo = {};
    chapterInfo.documentFileName = documentFileName;
    chapterInfo.id = ++this.chapterNumber;
    chapterInfo.level = level;
    chapterInfo.html = chapter.html;
    chapterInfo.parent = chapter.parent;
    chapterInfo.color = color;
    chapterInfo.header = chapter.header;
    chapterInfo.headerIdentifier = chapter.headerIdentifier;
    chapterInfo.chosenForPrint = false;
    chapterInfo.parent = getParentIdentifier;

    if (chapter.chapters && chapter.chapters.length > 0) {
      chapterInfo.hasSubChapters = true;
      this.chapterInfo = [...this.chapterInfo, chapterInfo];
      level = level + 1;
      chapter.chapters.forEach((subChapter) => {
        this.setChapterInfo(subChapter, level, color, documentFileName);
      });
    } else {
      chapterInfo.hasSubChapters = false;
      this.chapterInfo = [...this.chapterInfo, chapterInfo];
    }
  }

  mergeChapterInfo() {
    this.chapterInfo.forEach((item) => {
      if (item.hasSubChapters && item.headerIdentifier) {
        item.chapters = this.chapterInfo.filter(
          (chapterItem) => chapterItem.parent === item.headerIdentifier
        );
        this.chapterInfo = this.chapterInfo.filter(
          (chapterItem) => chapterItem.parent !== item.headerIdentifier
        );
      }
    });
  }

  getChapterById(chapters, id) {
    for (let i = 0; i < chapters.length; i++) {
      if (chapters[i].id === id) {
        return chapters[i];
      } else if (chapters[i].chapters && chapters[i].chapters.length > 0) {
        let foundSubChapter = this.getChapterById(chapters[i].chapters, id);
        if (foundSubChapter) {
          return foundSubChapter;
        }
      }
    }
  }

  async fetchJsonDocument(folder = "", title) {
    try {
      const url = `${this.getDocumentsEndpoint("load")}${
        folder && `/${encodeURIComponent(folder)}`
      }/${encodeURIComponent(title)}`;

      const response = await hfetch(url);

      if (!response.ok) {
        throw new Error(
          `Could not find document with title ${title} in folder with documents`
        );
      }

      return await response.json();
    } catch (err) {
      console.warn(
        `Kunde inte parsa JSON-dokumentet ${title}, kontrollera så att filen finns och är en .json-fil `
      );
      throw new Error(err);
    }
  }

  findChapters = (chapters, headerIdentifierToFind) => {
    return chapters.reduce((chaptersFound, chapter) => {
      if (chapter.chapters && chapter.chapters.length > 0) {
        chaptersFound = [
          ...chaptersFound,
          ...this.findChapters(chapter.chapters, headerIdentifierToFind),
        ];
      }
      if (chapter.headerIdentifier === headerIdentifierToFind) {
        return [...chaptersFound, chapter];
      }
      return chaptersFound;
    }, []);
  };

  /**
   * @summary method to find a certain chapter in a fetched document with a unique headerGUID.
   * it is used when user clicks a text-link to a certain document and header in the text in the document-window
   *
   * @memberof DocumentHandlerModel
   */
  getHeaderRef = (activeDocument, headerIdentifierToFind) => {
    const foundChapters = this.findChapters(
      activeDocument.chapters,
      headerIdentifierToFind
    );

    if (foundChapters.length > 1) {
      throw new Error("Two chapters with same header identifier found");
    } else {
      return foundChapters[0];
    }
  };

  /**
   * @summary Dynamically adds a React referenceObject to each chapter in fetched document.
   * Used by DocumentViewer to scroll a chapter/header into view inside #documentViewer.
   *
   * @memberof DocumentHandlerModel
   */
  setScrollReferences = (chapter) => {
    chapter.scrollRef = React.createRef();
    if (chapter.chapters.length > 0) {
      chapter.chapters.forEach((child) => {
        this.setScrollReferences(child);
      });
    }
  };

  setInternalId(chapter) {
    chapter.id = this.internalId;
    if (chapter.chapters.length > 0) {
      chapter.chapters.forEach((child) => {
        this.internalId = this.internalId + 1;
        this.setInternalId(child);
      });
    }
  }

  getCustomLink = (e) => {
    return (
      <CustomLink
        aTag={e}
        localObserver={this.localObserver}
        bottomMargin={true}
      ></CustomLink>
    );
  };

  /**
   * Private help method that adds all allowed html tags.
   *
   * @memberof Contents
   */
  getTagSpecificCallbacks = () => {
    let allowedHtmlTags = [];
    allowedHtmlTags.push({
      tagType: "br",
      callback: () => {
        return <LineBreak></LineBreak>;
      },
    });
    allowedHtmlTags.push({
      tagType: "ul",
      callback: (e) => {
        return <ULComponent ulComponent={e}></ULComponent>;
      },
    });
    allowedHtmlTags.push({
      tagType: "ol",
      callback: (e) => <OLComponent olComponent={e}></OLComponent>,
    });
    allowedHtmlTags.push({
      tagType: "li",
      callback: () => {},
    });
    allowedHtmlTags.push({
      tagType: "blockquote",
      callback: (e) => {
        if (e.attributes["data-accordion"]?.value === "true") {
          return (
            <AccordionSection
              blockQuoteTag={e}
              defaultColors={this.options.defaultDocumentColorSettings}
            />
          );
        } else {
          return (
            <BlockQuote
              blockQuoteTag={e}
              defaultColors={this.options.defaultDocumentColorSettings}
            />
          );
        }
      },
    });
    allowedHtmlTags.push({
      tagType: "h1",
      callback: (e) => {
        return <Heading headingTag={e}></Heading>;
      },
    });
    allowedHtmlTags.push({
      tagType: "h2",
      callback: (e) => {
        return <Heading headingTag={e}></Heading>;
      },
    });
    allowedHtmlTags.push({
      tagType: "h3",
      callback: (e) => {
        return <Heading headingTag={e}></Heading>;
      },
    });
    allowedHtmlTags.push({
      tagType: "h4",
      callback: (e) => {
        return <Heading headingTag={e}></Heading>;
      },
    });
    allowedHtmlTags.push({
      tagType: "h5",
      callback: (e) => {
        return <Heading headingTag={e}></Heading>;
      },
    });
    allowedHtmlTags.push({
      tagType: "h6",
      callback: (e) => {
        return <Heading headingTag={e}></Heading>;
      },
    });
    allowedHtmlTags.push({
      tagType: "a",
      callback: (e) => {
        this.getCustomLink.bind(this);
        return this.getCustomLink(e);
      },
    });
    allowedHtmlTags.push({
      tagType: "img",
      callback: (e) => {
        const dataType = e.dataset.type || "image";
        if (dataType === "image")
          return (
            <Img
              componentId={e.componentId}
              imgTag={e}
              localObserver={this.localObserver}
              baseUrl={this.mapServiceUrl}
            ></Img>
          );
        else if (dataType === "video")
          return (
            <Video
              imgTag={e}
              componentId={e.componentId}
              baseUrl={this.mapServiceUrl}
            ></Video>
          );
        else if (dataType === "audio")
          return (
            <Audio
              imgTag={e}
              componentId={e.componentId}
              baseUrl={this.mapServiceUrl}
            ></Audio>
          );
      },
    });
    allowedHtmlTags.push({
      tagType: "iframe",
      callback: (e) => {
        return <Iframe iframeTag={e} componentId={e.componentId}></Iframe>;
      },
    });
    allowedHtmlTags.push({
      tagType: "span",
      callback: (e) => {
        if (e.dataset && e.dataset.type === "iframe") {
          const iframeElement = document.createElement("iframe");
          iframeElement.setAttribute(
            "title",
            e.dataset.iframeTitle || "iframe"
          );
          iframeElement.setAttribute("src", e.dataset.iframeSrc || "");
          iframeElement.setAttribute("width", e.dataset.iframeWidth || "600");
          iframeElement.setAttribute(
            "height",
            e.dataset.iframeHeight || "373.5"
          );
          iframeElement.setAttribute("allowFullScreen", "true");
          const position = e.dataset.imagePosition || "left";
          iframeElement.setAttribute("data-image-position", position);
          iframeElement.componentId = e.componentId;
          return (
            <Iframe
              iframeTag={iframeElement}
              componentId={e.componentId}
            ></Iframe>
          );
        }
        return null;
      },
    });
    allowedHtmlTags.push({
      tagType: "source",
      callback: (e) => {
        return <Source sourceTag={e}></Source>;
      },
    });
    allowedHtmlTags.push({
      tagType: "p",
      callback: (e) => {
        return <Paragraph pTag={e}></Paragraph>;
      },
    });
    allowedHtmlTags.push({
      tagType: "figure",
      callback: (e) => {
        return <Figure figureTag={e}></Figure>;
      },
    });
    allowedHtmlTags.push({
      tagType: "strong",
      callback: (e) => {
        return <Strong strongTag={e}></Strong>;
      },
    });
    allowedHtmlTags.push({
      tagType: "u",
      callback: (e) => {
        return <Underline uTag={e}></Underline>;
      },
    });
    allowedHtmlTags.push({
      tagType: "em",
      callback: (e) => {
        return <Italic emTag={e}></Italic>;
      },
    });

    return allowedHtmlTags;
  };

  getMaterialUIComponentsForChapter = (chapter) => {
    return htmlToMaterialUiParser(
      chapter.html,
      this.getTagSpecificCallbacks()
    ).map((component, index) => {
      return <React.Fragment key={index}>{component}</React.Fragment>;
    });
  };

  hasSubChapters = (chapter) => {
    return chapter.chapters && chapter.chapters.length > 0;
  };

  appendComponentsToChapter = (chapter) => {
    if (this.hasSubChapters(chapter)) {
      chapter.chapters.forEach((subChapter) => {
        subChapter.components =
          this.getMaterialUIComponentsForChapter(subChapter);
        if (this.hasSubChapters(subChapter)) {
          this.appendComponentsToChapter(subChapter);
        }
      });
    }

    let chapterComponents = this.getMaterialUIComponentsForChapter(chapter);
    chapter.components = chapterComponents;
  };

  appendParsedComponentsToDocument = () => {
    const { activeDocument } = this.props;
    let content = { ...activeDocument };
    content.chapters.forEach((chapter, _index) => {
      this.appendComponentsToChapter(chapter);
    });
    this.setState({ activeContent: content });
  };

  /**
   * @summary Dynamically adds a object to each chapter in fetched document.
   * it is used to keep track of the parent when changing menu-views in application
   *
   * @memberof DocumentHandlerModel
   */
  setParentChapter(chapter, parent) {
    chapter.parent = parent;
    if (chapter.chapters.length > 0) {
      chapter.chapters.forEach((child) => {
        this.setParentChapter(child, chapter);
      });
    }
  }
}
