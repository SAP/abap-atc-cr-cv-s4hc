import { Icon, Input, InputPropTypes, ResponsivePopoverDomRef, ShellBar, ShellBarItem, ShellBarItemPropTypes } from "@ui5/webcomponents-react";
import { useI18nBundle } from '@ui5/webcomponents-react-base';
import { RefObject, useContext, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { BundleID } from "..";
import { useUpdateSearchParams } from "../hooks/useUpdateSearchParams";
import { DataContext } from "../providers/DataProvider";

export default function PageBar({ themeRef }: {
    themeRef: RefObject<ResponsivePopoverDomRef>
}) {
    const i18nBundle = useI18nBundle(BundleID);

    const { fileContent: value } = useContext(DataContext);
    const [ query ] = useSearchParams();
    const updateQuery = useUpdateSearchParams();

    const timeOutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
    const searchQuery = query.get("q");

    const callThemePopover: ShellBarItemPropTypes["onClick"] = function(event) {
        if (themeRef.current?.isOpen()) {
            themeRef.current.close();
        } else {
            themeRef.current?.showAt(event.detail.targetRef);
        }
    }
    
    const handleSearchChange: InputPropTypes["onInput"] = function (event) {
        const value = event.target.value;

        clearTimeout(timeOutRef.current);

        if (value) {
            timeOutRef.current = setTimeout(() => {
                updateQuery(params => params.set("q", value));
            }, 250);
        } else {
            updateQuery(params => params.delete("q"));
        }
    }

    return <ShellBar
        logo={<img alt="SAP Logo" src={import.meta.env.BASE_URL + "logo.svg"} />}
        primaryTitle="Cloudification Repository Viewer"
        searchField={value && <Input placeholder={i18nBundle.getText("SEARCH")} icon={<Icon name="search" />} value={searchQuery || ""} onInput={handleSearchChange} showClearIcon/>}
        secondaryTitle="Object Search"
        showSearchField
    >
        <ShellBarItem
            icon="palette"
            text="Themes"
            onClick={callThemePopover}
        />
    </ShellBar>
}
