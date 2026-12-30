/**
 * WordPress dependencies
 */
import { __ } from "@wordpress/i18n";
import { useEffect } from "@wordpress/element";
import { useBlockProps, InnerBlocks } from "@wordpress/block-editor";
import { Button } from "@wordpress/components";
import { select, dispatch, useSelect } from "@wordpress/data";
import { createBlock } from "@wordpress/blocks";

const ALLOWED_BLOCKS = ["accordion-toggle/accordion-item"];

const {
    BlockProps
} = window.EBAccordionControls;

/**
 * Internal dependencies
 */
import classnames from "classnames";
import Inspector from "./inspector";
import { times } from "lodash";
import Style from "./style";

const Edit = (props) => {
    const {
        attributes,
        setAttributes,
        isSelected,
        clientId
    } = props;
    const {
        blockId,
        classHook,
        accordionType,
        displayIcon,
        tabIcon,
        expandedIcon,
        tagName,
        faqSchema,
        accordionChildCount,
        titleOrientation,
    } = attributes;

    // Editor preview for the "image" type. The front end swaps this image on
    // click; in the editor we show the open item's, or the first one that has
    // an image.
    const accordionTypeClass =
        accordionType === "image"
            ? " eb-accordion-type-image"
            : accordionType === "horizontal"
                ? " eb-accordion-type-horizontal"
                : "";
    const orientationClass =
        accordionType === "horizontal"
            ? titleOrientation === "top-bottom"
                ? " eb-accordion-top-bottom"
                : " eb-accordion-bottom-top"
            : "";
    const previewImage = useSelect(
        (sel) => {
            if (accordionType !== "image") return null;
            const items = sel("core/block-editor").getBlocks(clientId) || [];
            const picked =
                items.find(
                    (item) => item.attributes?.clickable && item.attributes?.imageUrl
                ) || items.find((item) => item.attributes?.imageUrl);
            return picked
                ? {
                      url: picked.attributes.imageUrl,
                      alt: picked.attributes.imageAlt || "",
                  }
                : null;
        },
        [accordionType, clientId]
    );

    const enhancedProps = {
        ...props,
        blockPrefix: 'eb-accordion',
        style: <Style {...props} />
    };

    const addAccordion = () => {
        const innerBlocks = [
            ...select("core/block-editor").getBlocks(clientId),
        ];
        let count = innerBlocks ? innerBlocks.length : 3;

        const newBlock = createBlock("accordion-toggle/accordion-item", {
            itemId: String(count + 1),
            title: __(`Accordion title ${count + 1}`, "essential-blocks"),
            inheritedAccordionType: accordionType,
            inheritedTagName: tagName,
            inheritedDisplayIcon: displayIcon,
            inheritedTabIcon: tabIcon,
            inheritedExpandedIcon: expandedIcon,
            parentBlockId: blockId,
        });
        innerBlocks.splice(innerBlocks.length, 0, newBlock);
        dispatch("core/block-editor")
            .replaceInnerBlocks(clientId, innerBlocks)
            .then(() => {
                setAttributes({ accordionChildCount: count + 1 });
            });
    };

    useEffect(() => {
        if (!tabIcon) {
            setAttributes({ tabIcon: "fas fa-angle-right" });
        }
        if (!expandedIcon) {
            setAttributes({ expandedIcon: "fas fa-angle-down" });
        }
        const parentBlocks = select("core/block-editor").getBlocksByClientId(
            clientId
        )[0];

        const innerBlocks = parentBlocks?.innerBlocks;

        const { updateBlockAttributes } = dispatch("core/block-editor");

        if (innerBlocks) {
            times(innerBlocks.length, (n) => {
                updateBlockAttributes(innerBlocks[n].clientId, {
                    itemId: String(n + 1),
                    inheritedAccordionType: accordionType,
                    inheritedDisplayIcon: displayIcon,
                    inheritedTabIcon: tabIcon,
                    inheritedExpandedIcon: expandedIcon,
                    inheritedTagName: tagName,
                    faqSchema: faqSchema,
                    parentBlockId: parentBlocks.attributes.blockId,
                });
            });
        }
    }, []);

    const insertAccodionItem = (accordionChildCount) => {
        return times(accordionChildCount, (n) => [
            "accordion-toggle/accordion-item",
            {
                itemId: String(n + 1),
                title: __(`Accordion title ${n + 1}`, "essential-blocks"),
                inheritedAccordionType: accordionType,
                inheritedDisplayIcon: displayIcon,
                inheritedTabIcon: "fas fa-angle-right",
                inheritedExpandedIcon: "fas fa-angle-down",
                inheritedTagName: tagName,
                faqSchema: faqSchema,
                parentBlockId: blockId,
            },
        ]);
    };

    return (
        <>
            {isSelected && <Inspector {...props} addAccordion={addAccordion} />}
            <BlockProps.Edit {...enhancedProps}>
                <div
                    className={`eb-parent-wrapper eb-parent-${blockId} ${classHook}`}
                >
                    <div
                        className={`${blockId} eb-accordion-container${accordionTypeClass}${orientationClass}`}
                    >
                        <div className="eb-accordion-inner">
                            <InnerBlocks
                                template={insertAccodionItem(
                                    accordionChildCount
                                )}
                                templateLock={false}
                                allowedBlocks={ALLOWED_BLOCKS}
                            />
                        </div>
                        {accordionType === "image" && (
                            <div className="eb-accordion-image-container">
                                {previewImage ? (
                                    <img
                                        src={previewImage.url}
                                        alt={previewImage.alt}
                                    />
                                ) : (
                                    /* Editor only: shows where the image will go
                                       before any item has one. save() never
                                       writes this. */
                                    <div
                                        className="eb-accordion-image-placeholder"
                                        aria-label={__(
                                            "No accordion image set yet",
                                            "essential-blocks"
                                        )}
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            width="56"
                                            height="56"
                                            fill="currentColor"
                                            aria-hidden="true"
                                            focusable="false"
                                        >
                                            <circle cx="8" cy="8.5" r="2.5" />
                                            <path d="M4 19l5-6 3 3.5L15.5 11 21 19H4z" />
                                        </svg>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="eb-accordion-add-button">
                        <Button
                            className="is-default"
                            label={__("Add Accordion Item", "essential-blocks")}
                            icon="plus-alt"
                            onClick={addAccordion}
                        >
                            <span className="eb-accordion-add-button-label">
                                {__("Add Accordion Item", "essential-blocks")}
                            </span>
                        </Button>
                    </div>
                </div>
            </BlockProps.Edit>
        </>
    );
};

export default Edit;
