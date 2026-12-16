// Generated from api-contracts/public.yaml. Do not edit.
export interface paths {
    "/public/files/{versionId}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["previewPublishedFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/publication": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getPublication"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/products/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getProduct"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/products/by-ids": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getProductsByIds"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/product-filters": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getProductFilters"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/resources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listPublicResources"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/selection/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["selectionStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/selection/chat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["selectionChat"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/selection/inquiry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["submitSelectionInquiry"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        SelectionInquiryInput: {
            requestId: string;
            contact: string;
            note: string;
            consent: boolean;
            items?: components["schemas"]["SelectionInquiryItem"][];
        };
        SelectionInquiryItem: {
            name: string;
            quantity: number;
        };
        SelectionInquiryReceipt: {
            reference: string;
        };
        ApiError: {
            code: string;
            message: string;
            requestId: string;
            fieldErrors?: {
                [key: string]: string[];
            };
        };
        AssetReference: {
            assetId: string;
            fileVersionId: string;
            url: string;
            width: number | null;
            height: number | null;
            variants: {
                url: string;
                width: number;
                format: string;
            }[];
        };
        /** @enum {string} */
        ConfigurationState: "none" | "known" | "unconfirmed";
        /** @enum {string} */
        VerificationState: "unreviewed" | "reviewed" | "conflict";
        NumericFact: {
            /** @description Original product-level display wording; canonical values and verification retain their meaning. */
            displayLabel?: string;
            value: number | null;
            unit: string | null;
            verification: components["schemas"]["VerificationState"];
            evidenceRefs: string[];
        };
        TextFact: {
            /** @description Original product-level display wording; canonical values and verification retain their meaning. */
            displayLabel?: string;
            value: string | null;
            unit: string | null;
            verification: components["schemas"]["VerificationState"];
            evidenceRefs: string[];
        };
        TextListFact: {
            /** @description Original product-level display wording; canonical values and verification retain their meaning. */
            displayLabel?: string;
            value: string[] | null;
            unit: string | null;
            verification: components["schemas"]["VerificationState"];
            evidenceRefs: string[];
        };
        Specifications: {
            cutoutWidthMm?: components["schemas"]["NumericFact"];
            cutoutHeightMm?: components["schemas"]["NumericFact"];
            maxPanelThicknessMm?: components["schemas"]["NumericFact"];
            material?: components["schemas"]["TextFact"];
            mounting?: components["schemas"]["TextFact"];
            interfaces?: components["schemas"]["TextListFact"];
            brand?: components["schemas"]["TextFact"];
            connection?: components["schemas"]["TextFact"];
            orientation?: components["schemas"]["TextFact"];
            cable?: components["schemas"]["TextFact"];
            includedItems?: components["schemas"]["TextFact"];
            cutout?: components["schemas"]["TextFact"];
            outsideDimensions?: components["schemas"]["TextFact"];
            cutoutTolerance?: components["schemas"]["TextFact"];
            ipRating?: components["schemas"]["TextFact"];
            cutoutDiameterMm?: components["schemas"]["NumericFact"];
        };
        Configuration: {
            configurationId: string;
            configurationKey: string;
            revision: number;
            specifications: components["schemas"]["Specifications"];
            interfaceConfiguration?: components["schemas"]["InterfaceConfiguration"];
        };
        Sku: {
            skuId: string;
            configurationId: string | null;
            unit: string;
            packagingKey: string;
            packagingQuantity: string;
        };
        Resource: {
            assetId: string;
            fileVersionId: string;
            displayName: string;
            relationKind: string;
            /** @enum {string} */
            visibility: "public" | "private";
            url: string;
            mimeType: string;
            digest: string;
            byteSize: number;
            /** @enum {string} */
            associationState?: "confirmed" | "candidate" | "unassigned";
            associationEvidence?: string;
        };
        ProductListItem: {
            productId: string;
            legacyPid: string | null;
            model: string;
            displayName: string;
            categoryId: string;
            configurationState: components["schemas"]["ConfigurationState"];
            summary: string;
            thumbnail: components["schemas"]["AssetReference"] | null;
        };
        RecoverySuggestion: {
            clearFilters: ("categoryId" | "cutout" | "interface" | "material" | "mounting")[];
            count: number;
        };
        ProductListResponse: {
            releaseId: string;
            items: components["schemas"]["ProductListItem"][];
            page: number;
            pageSize: number;
            total: number;
            recoverySuggestions: components["schemas"]["RecoverySuggestion"][];
        };
        FilterOption: {
            value: string;
            label: string;
        };
        FilterResponse: {
            releaseId: string;
            categories: components["schemas"]["FilterOption"][];
            cutouts: components["schemas"]["FilterOption"][];
            interfaces: components["schemas"]["FilterOption"][];
            materials: components["schemas"]["FilterOption"][];
            mountings: components["schemas"]["FilterOption"][];
        };
        ProductDetail: {
            productId: string;
            legacyPid: string | null;
            model: string;
            displayName: string;
            categoryId: string;
            configurationState: components["schemas"]["ConfigurationState"];
            summary: string;
            thumbnail: components["schemas"]["AssetReference"] | null;
            brandKey: string;
            revision: number;
            specifications: components["schemas"]["Specifications"];
            configurations: components["schemas"]["Configuration"][];
            skus: components["schemas"]["Sku"][];
            resources: components["schemas"]["Resource"][];
            evidence?: components["schemas"]["CatalogEvidence"][];
            purchaseUrl?: string;
            sourceDescription?: string;
            publicPrice?: components["schemas"]["PublicPrice"];
            documentBundle?: components["schemas"]["ProductDocumentBundle"];
        };
        /** @enum {string} */
        Locale: "zh-CN" | "en";
        InterfaceCounts: {
            ethernet?: number;
            usb?: number;
            power?: number;
            serial?: number;
            video?: number;
            optical?: number;
            audio?: number;
            switch?: number;
            button?: number;
            aviation?: number;
        };
        InterfaceOptions: {
            db9?: number;
            db15?: number;
            db25?: number;
            db50?: number;
            hdmi?: number;
            dvi?: number;
            vga?: number;
            displayport?: number;
            usbA?: number;
            usbB?: number;
            usbC?: number;
            usbHorizontal?: number;
            usbVertical?: number;
            usbVersion2?: number;
            usbVersion3?: number;
            usbVersion4?: number;
            serialRs232?: number;
            serialRs485?: number;
            powerCn?: number;
            powerCn3?: number;
            powerCn5?: number;
            powerUs?: number;
            powerEu?: number;
            powerIec?: number;
            db9FemaleSolder?: number;
            db9MaleSolder?: number;
            db9FemaleFemale?: number;
            aviationPins9?: number;
        };
        InterfaceConfiguration: {
            counts: components["schemas"]["InterfaceCounts"];
            options: components["schemas"]["InterfaceOptions"];
            verification: components["schemas"]["VerificationState"];
            evidenceRefs: string[];
        };
        CatalogEvidence: {
            evidenceId: string;
            kind: string;
            title: string;
            url: string;
            excerpt: string;
            verification: components["schemas"]["VerificationState"];
            page?: number;
        };
        PublicPrice: {
            amount: string | null;
            /** @description Explicit ordinary invoice public quote imported from the reviewed public price dataset. */
            ordinaryAmount?: string;
            /** @description Explicit special VAT invoice public quote returned by the legacy reviewed public quote function. */
            specialAmount?: string;
            /** Format: date */
            sourceDate?: string;
            currency: string;
            unit: string;
            /** @enum {string} */
            taxBasis: "included" | "excluded" | "unknown";
            sourceLabel: string;
        };
        /** @enum {string} */
        SelectionIntent: "modelLookup" | "requirementsSearch" | "comparison" | "documentLookup" | "troubleshooting";
        SelectionRequirement: {
            /** @enum {string} */
            name: "cutout" | "panelThickness" | "interface" | "interfaceCount" | "interfaceOption" | "connection" | "orientation" | "cable" | "ipRating" | "voltage" | "poe" | "quantity" | "material" | "mounting" | "control" | "colors" | "application" | "environment" | "performance" | "fixedCutout" | "tiers" | "buzzer" | "protocol" | "coding" | "pins" | "assembly" | "cableUse" | "ioRole" | "ioPorts" | "purpose";
            value: string | null;
            unit: string | null;
            /** @enum {string} */
            confirmation: "confirmed" | "unknown";
            modelRef: string | null;
            sourceTurn: number;
        };
        SelectionContext: {
            intent: components["schemas"]["SelectionIntent"];
            brand: string;
            requestedModels: string[];
            requirements: components["schemas"]["SelectionRequirement"][];
            requestedFields: ("cutout" | "panelThickness" | "material" | "mounting" | "connection" | "orientation" | "cable" | "ipRating" | "documents")[];
        };
        /** @enum {string} */
        SelectionConfirmationReason: "providerRequested" | "recoveredCandidates" | "noCandidate" | "missingRequirements" | "unreviewedEvidence" | "conflictingEvidence" | "unmetRequirements" | "additionalModelRequirements" | "sourcePolicy";
        SelectionCandidate: {
            product: components["schemas"]["ProductListItem"];
            configurationId: string | null;
            /** @enum {string} */
            match: "exact" | "candidate" | "unmet";
            evidenceRefs: string[];
        };
        EngineeringResult: {
            ruleId: string;
            modelRef: string;
            /** @enum {string} */
            comparison: "satisfied" | "unmet" | "unknown" | "conflict" | "documented";
            requestedValue: string | null;
            documentedValue: string | null;
            unit: string | null;
            evidenceRefs: string[];
        };
        SelectionDecision: {
            candidates: components["schemas"]["SelectionCandidate"][];
            evidence: components["schemas"]["CatalogEvidence"][];
            unmetRequirements: string[];
            followupQuestions: string[];
            confirmationReasons: components["schemas"]["SelectionConfirmationReason"][];
            engineeringResults: components["schemas"]["EngineeringResult"][];
            /** @description Applied deterministic decision rule for source scope and audit */
            ruleId?: string;
        };
        SelectionChatInput: {
            releaseId: string;
            locale?: components["schemas"]["Locale"];
            brand?: string;
            message: string;
            history?: {
                /** @enum {string} */
                role: "user" | "assistant";
                content: string;
            }[];
        };
        SelectionChatResponse: {
            releaseId: string;
            answer: string;
            summary: string;
            context: components["schemas"]["SelectionContext"];
            decision: components["schemas"]["SelectionDecision"];
            needsHuman: boolean;
            /** @enum {string} */
            mode: "rules" | "provider";
        };
        ProductDocumentBundle: {
            url: string;
            fileCount: number;
            byteSize: number;
            exactCount: number;
            seriesCount: number;
            catalogueCount: number;
            /** @description Explicit legacy CAD-list mechanical references whose configuration applicability remains unreviewed; never counted as confirmed exact-model files. */
            mechanicalCount?: number;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    previewPublishedFile: {
        parameters: {
            query: {
                releaseId: string;
            };
            header?: never;
            path: {
                versionId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Published PDF or image rendered inline within its retained release. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                    "image/gif": string;
                    "image/avif": string;
                };
            };
            /** @description File is unavailable or outside the published release. */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    getPublication: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        releaseId: string;
                    };
                };
            };
            /** @description Business rejection or request failure */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    listProducts: {
        parameters: {
            query: {
                releaseId: string;
                locale?: components["schemas"]["Locale"];
                q?: string;
                categoryId?: string;
                cutout?: string;
                interface?: string;
                material?: string;
                mounting?: string;
                page?: number;
                pageSize?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductListResponse"];
                };
            };
            /** @description Business rejection or request failure */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    getProduct: {
        parameters: {
            query: {
                releaseId: string;
                locale?: components["schemas"]["Locale"];
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        releaseId: string;
                        product: components["schemas"]["ProductDetail"];
                    };
                };
            };
            /** @description Business rejection or request failure */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    getProductsByIds: {
        parameters: {
            query: {
                ids: string;
                releaseId: string;
                locale?: components["schemas"]["Locale"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        releaseId: string;
                        items: components["schemas"]["ProductDetail"][];
                    };
                };
            };
            /** @description Business rejection or request failure */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    getProductFilters: {
        parameters: {
            query: {
                releaseId: string;
                locale?: components["schemas"]["Locale"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FilterResponse"];
                };
            };
            /** @description Business rejection or request failure */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    listPublicResources: {
        parameters: {
            query: {
                releaseId: string;
                locale?: components["schemas"]["Locale"];
                q?: string;
                productId?: string;
                page?: number;
                pageSize?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        releaseId: string;
                        items: components["schemas"]["Resource"][];
                        page: number;
                        pageSize: number;
                        total: number;
                    };
                };
            };
            /** @description Business rejection or request failure */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    selectionStatus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Configured selection mode and public model name; no supplier secrets. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        mode: "rules" | "provider";
                        model: string | null;
                    };
                };
            };
        };
    };
    selectionChat: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SelectionChatInput"];
            };
        };
        responses: {
            /** @description Verified selection decision and evidence */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SelectionChatResponse"];
                };
            };
            /** @description Business rejection or request failure */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
    submitSelectionInquiry: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SelectionInquiryInput"];
            };
        };
        responses: {
            /** @description Confirmed staff receipt */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SelectionInquiryReceipt"];
                };
            };
            /** @description Submission rejected or unconfirmed */
            default: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiError"];
                };
            };
        };
    };
}
