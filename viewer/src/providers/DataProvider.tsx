import { IllustratedMessage, MultiComboBoxPropTypes, ResponsivePopoverDomRef, SelectPropTypes, ValueState } from "@ui5/webcomponents-react";
import { useI18nBundle } from "@ui5/webcomponents-react-base";
import { Context, PropsWithChildren, createContext, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BundleID } from "..";
import { FilterProvider } from "./FilterProvider";
import { useUpdateSearchParams } from "../hooks/useUpdateSearchParams";

import PageBar from "../components/PageBar";
import PageFilter from "../components/PageFilter";
import ThemePopover from "../components/ThemePopover";
import files from "../data/contents.json";

/**
 * @interface ObjectRelease
 * @description The parent object object elements
 * 
 * @property {string} formatVersion The format version of the json file
 * @property {ObjectElement[]} objectReleaseInfo An array of all elements (Objects)
 * @property {ObjectElement[]} objectClassifications An array of all elements when the version is classficiations
 */
export interface ObjectRelease {
    formatVersion: string;
    objectReleaseInfo: ObjectElement[];
    objectClassifications: ObjectElement[];
}

export interface ABAPRelease {
    filename: string;
    release: string;
}
export interface PartnerAPI {
    filename: string;
    namespace: string;
}
export type ABAPContents = {
    s4public: ABAPRelease[];
    s4private: ABAPRelease[];
    btp: ABAPRelease[];
    partnerOnly: ABAPRelease[];
    partnerAPIs: PartnerAPI[];
};
export const Files: ABAPContents = files as any;

export const Products = {
    s4public: { private: false, name: "SAP Cloud ERP" },
    s4private: { private: true, name: "SAP Cloud ERP Private" },
    btp: { private: false, name: "SAP BAIP ABAP Environment" },
    partnerOnly: { private: false, name: "Partner APIs Only" }
}

// Type guard to differentiate real product keys (those with ABAP release arrays) from other collections like partnerAPIs
function isProductKey(key: string): key is keyof typeof Products {
    return Object.prototype.hasOwnProperty.call(Products, key);
}

export type Classification = "concept" | "oneObject" | "multipleObjects" | "";

export type ElementState = keyof typeof States;

/**
 * @interface BaseObjectElement
 * @description The Base Element with informations about ABAP Objects
 * 
 * @property {string} softwareComponent The software component where the ABAP Object is part of
 * @property {string} applicationComponent The application component where the ABAP Object is part of
 * @property {string} state The state of the ABAP Object e.g. deprecated
 */
export interface BaseObjectElement extends BaseObjectElementSuccessor {
    softwareComponent: string;
    applicationComponent: string;
    state: ElementState;
    labels?: string[];
}

/**
 * @interface BaseObjectElementSuccessor
 * @description The Base Successor Element which is used in a Base Element and Release Info
 *              It represents all base properties of every Element in the Cloudification Repository
 * 
 * @property {string} tadirObject The TADIR Object
 * @property {string} tadirObjName The TADIR Object Name
 * @property {string} objectType The Object Type
 * @property {string} objectKey The Object Key
 */
export interface BaseObjectElementSuccessor {
    tadirObject: string;
    tadirObjName: string;
    objectType: string;
    objectKey: string;
}

/**
 * @interface ReleaseInfoElement
 * @description The Release Info Element which is an Base Element with the classification of an succesor
 * 
 * @property {Classification} successorClassification The classification of an successor
 * 
 * @extends BaseObjectElement
 */
export interface ReleaseInfoElement extends BaseObjectElement {
    successorClassification: Classification;
}

/**
 * @interface ReleaseInfoElementConcept
 * @description When successorClassification is set to "concept" the successorConceptName is required
 * 
 * @property {string} successorConceptName The concept name of the ABAP Object
 * 
 * @extends ReleaseInfoElement
 */
export interface ReleaseInfoElementConcept extends ReleaseInfoElement {
    successorClassification: "concept",
    successorConceptName: string;
}

/**
 * @interface ReleaseInfoElementOther
 * @description The Release Info Element which has Successors in it
 * 
 * @property {BaseObjectElementSuccessor[]} succesors The successors of the Release Info Element
 * 
 * @extends ReleaseInfoElement
 */
export interface ReleaseInfoElementOther extends ReleaseInfoElement {
    successors: BaseObjectElementSuccessor[];
}

export type ObjectElement = ReleaseInfoElementConcept | ReleaseInfoElementOther;

/**
 * @interface DataContextProps
 * @description The props for the DataContext
 * 
 * @param {ObjectElement | null} value The values of the target json (latest...)
 * @param {string} version The current version (file)
 * @param {void} handleSelectChange The function to handle select change
 */
export interface DataContextProps {
    fileContent: ObjectElement[] | null;
    selectedFile: ABAPRelease | undefined;
    product: string;
    release: string;
    partnerAPIs: string[];
    availableReleases: ABAPRelease[];
    availablePartnerNamespaces: PartnerAPI[];
    handleProductChange: SelectPropTypes["onChange"];
    handleReleaseChange: SelectPropTypes["onChange"];
    handleNamespacesChange: MultiComboBoxPropTypes["onSelectionChange"];
}

export interface State {
    label: string;
    state: keyof typeof ValueState;
    level: string;
}

export const DataContext: Context<DataContextProps> = createContext({} as DataContextProps);

export const States: Record<string, State> = {
    deprecated: {
        label: "Deprecated",
        state: "Error",
        level: "B"
    },
    notToBeReleased: {
        label: "Not To Be Released",
        state: "Warning",
        level: "C"
    },
    released: {
        label: "Released",
        state: "Success",
        level: "A"
    },
    classicAPI: {
        label: "Classic API",
        state: "Success",
        level: "B"
    },
    noClassicAPI: {
        label: "No Classic API",
        state: "Error",
        level: "D"
    },
    unknown: {
        label: "Unknown",
        state: "None",
        level: "Unknown"
    },
    noAPI: {
        label: "No API",
        state: "Error",
        level: "D"
    },
    internalAPI: {
        label: "Internal API",
        state: "Warning",
        level: "C"
    },
}

const contentFiles = import.meta.glob<ObjectRelease>("../data/contents/*.json", {
    eager: true,
    import: "default"
});

export function loadFile(filename: string): ObjectElement[] | null {
    try {
        const data = contentFiles["../data/contents/" + filename];
        return data.objectReleaseInfo || data.objectClassifications;
    } catch (error) {
        return null
    }
}

export function DataProvider({ children }: PropsWithChildren) {
    const i18nBundle = useI18nBundle(BundleID);

    const [query] = useSearchParams();
    const updateQuery = useUpdateSearchParams();

    const defaultProduct = "s4private";
    const defaultRelease = "Latest";
    const defaultPartnerAPIs = "";

    const [classicAPIs] = useState<ObjectElement[] | null>(loadFile("objectClassifications_SAP.json"));

    // compatibility with old file names
    const [legacyVersion] = useState(() => {
        const version = query.get("version");
        if (!version) {
            return undefined;
        }
        for (const product in Files) {
            const productKey = product as keyof typeof Files;
            for (const release of Files[productKey] as ABAPRelease[]) {
                if (release.filename === version) {
                    return { product, release: release.release };
                }
            }
        }
        return undefined;
    });

    useEffect(() => {
        updateQuery(params => params.delete("version"));
    }, [updateQuery]);

    const [product, setProduct] = useState<string>(legacyVersion?.product || query.get("product") || defaultProduct);
    const [release, setRelease] = useState<string>(legacyVersion?.release || query.get("release") || defaultRelease);
    const [partnerAPIs, setPartnerAPIs] = useState<string[]>(query.get("partnerNamespaces")?.split(",") ?? []);
    const [fileContent, setFileContent] = useState<ObjectElement[] | null>(null);

    const availableReleases = useMemo(() => {
        const productKey = product as keyof typeof Files;
        return Files[productKey] as ABAPRelease[];
    }, [product]);

    const availablePartnerNamespaces = useMemo(() => {
        if (product !== "s4private" && product !== "partnerOnly") {
            return [];
        }
        return Files["partnerAPIs"];
    }, [product]);

    const selectedFile = useMemo(() => {
        if (!isProductKey(product)) {
            return undefined;
        }
        // Within this branch product is limited to s4public | s4private | btp and thus the array contains ABAPRelease entries
        const releases = Files[product] as ABAPRelease[];
        return releases.find(item => item.release === release);
    }, [product, release]);

    useEffect(() => {
        const isCurrentReleaseAvailable = availableReleases.some(some => some.release === release);
        if (!isCurrentReleaseAvailable) {
            setRelease(defaultRelease);
        }
    }, [availableReleases, release])

    useEffect(() => {
        const isValidPartnerAPIs = partnerAPIs.every(usedPartnerAPI => availablePartnerNamespaces.some(available => available.namespace === usedPartnerAPI));
        if (!isValidPartnerAPIs) {
            setPartnerAPIs([]);
        }
    }, [availablePartnerNamespaces, partnerAPIs])

    useEffect(() => {
        updateQuery(params => {
            if (product === defaultProduct) {
                params.delete("product");
            } else {
                params.set("product", product);
            }
            if (release === defaultRelease) {
                params.delete("release");
            } else {
                params.set("release", release);
            }

            const partnerAPIsString = partnerAPIs.join(",");
            if (partnerAPIs.length === 0 || partnerAPIsString === defaultPartnerAPIs) {
                params.delete("partnerNamespaces");
            } else {
                params.set("partnerNamespaces", partnerAPIsString);
            }
        });
    }, [product, release, partnerAPIs, updateQuery]);

    useEffect(() => {
        if (product === "partnerOnly") {
            const namespacesToLoad = partnerAPIs.length > 0 ? partnerAPIs : Files.partnerAPIs.map(item => item.namespace);
            const extraPartnerAPIs = namespacesToLoad
                .map(partnerAPI => Files.partnerAPIs.find(item => item.namespace === partnerAPI)?.filename)
                .filter((item): item is string => !!item)
                .map(filename => loadFile(filename))
                .flatMap(item => item || []);
            setFileContent(extraPartnerAPIs);
        } else if (selectedFile) {
            const releasedAPIs = loadFile(selectedFile.filename);
            if (Products[product as keyof typeof Products].private && releasedAPIs && classicAPIs) {
                const extraPartnerAPIs = partnerAPIs
                    .map(partnerAPI => Files.partnerAPIs.find(item => item.namespace === partnerAPI)?.filename)
                    .filter((item): item is string => !!item)
                    .map(filename => loadFile(filename))
                    .flatMap(item => item || []);
                setFileContent([...releasedAPIs, ...classicAPIs, ...extraPartnerAPIs])
            } else {
                setFileContent(releasedAPIs);
            }
        }
    }, [selectedFile, classicAPIs, partnerAPIs, product]);

    const handleProductChange: DataContextProps["handleProductChange"] = function (event) {
        const value = event.target.value;

        if (value) {
            setProduct(value);
            return;
        }

        event.preventDefault();
    }
    const handleReleaseChange: DataContextProps["handleReleaseChange"] = function (event) {
        const value = event.target.value;

        if (value) {
            setRelease(value);
            return;
        }

        event.preventDefault();
    }
    const handleNamespacesChange: MultiComboBoxPropTypes["onSelectionChange"] = function (event) {
        setPartnerAPIs(event.detail.items.map(item => item.text))
        event.preventDefault();
    }

    const themeRef = useRef<ResponsivePopoverDomRef>(null);
    return (
        <DataContext.Provider value={{
            fileContent: fileContent,
            selectedFile: selectedFile,
            product: product,
            release: release,
            partnerAPIs: partnerAPIs,
            availableReleases: availableReleases,
            availablePartnerNamespaces: availablePartnerNamespaces,
            handleProductChange: handleProductChange,
            handleReleaseChange: handleReleaseChange,
            handleNamespacesChange: handleNamespacesChange
        }}>
            <FilterProvider>
                <PageBar themeRef={themeRef} />
                <ThemePopover ref={themeRef} />
                <PageFilter />

                {fileContent ? children : <IllustratedMessage
                    name="TntUnableToLoad"
                    titleText={i18nBundle.getText("VERSION_NOT_FOUND")}
                    subtitleText={i18nBundle.getText("FILE_NOT_FOUND", product)}
                />}
            </FilterProvider>
        </DataContext.Provider>
    )
}
