/**
 * "Individual Accordion Item" - every per-item setting, edited from the parent
 * block's General tab.
 *
 * The items keep their own attributes; this control reads the inner blocks and
 * writes straight back to them with updateBlockAttributes. Nothing is copied
 * into a parent-level list, so no existing accordion's stored data has to move.
 *
 * The row markup (ul.eb-sortable-accordion-list > li.drag-helper > ...) is the
 * one Essential Blocks uses, so the styling already shipped in dist/modules.css
 * applies as-is. Reordering is plain HTML5 drag-and-drop: the SortControl that
 * EB drags with is not part of dist/modules.js, so it cannot be imported here.
 */

/**
 * WordPress dependencies
 */
import { __ } from "@wordpress/i18n";
import { MediaUpload } from "@wordpress/block-editor";
import {
    PanelBody,
    ButtonGroup,
    Button,
    TextControl,
    ToggleControl,
} from "@wordpress/components";
import { useState, useEffect } from "@wordpress/element";
import { select, dispatch, useSelect, useDispatch } from "@wordpress/data";
import { createBlock } from "@wordpress/blocks";

/**
 * Internal dependencies
 */
import { MEDIA_TYPES } from "../../accordion-item/src/constants";

const { ColorControl, EBIconPicker, ImageAvatar } = window.EBAccordionControls;

const trashStyle = {
    fontSize: 14,
    borderLeft: "1px solid #ebebeb",
    lineHeight: "2.5em",
    flex: 2,
    textAlign: "center",
    display: "flex",
    justifyContent: "center",
};

const DragIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 512 512"
        style={{ height: 14 }}
        aria-hidden="true"
        focusable="false"
    >
        <path
            d="M512 256L402.6 146.6 402.6 210.3 301 210.3 301 109.4 365.4 109.4 256 0 146.6 109.4 211 109.4 211 210.3 109.4 210.3 109.4 146.6 0 256 109.4 365.4 109.4 300.3 211 300.3 211 402.6 146.6 402.6 256 512 365.4 402.6 301 402.6 301 300.3 402.6 300.3 402.6 365.4z"
            style={{ fill: "#a9a9a9" }}
        />
    </svg>
);

const TrashIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 512 512"
        style={{ width: 14 }}
        aria-hidden="true"
        focusable="false"
    >
        <path
            d="M423.3 86.6H89c-16.8.1-32.2 9.3-40.1 24.1-7.9 14.8-7.1 32.7 2.2 46.8l37.2 55.6V456c0 30.9 25.1 56 56 56h223.9c30.9 0 56-25.1 56-56V213.1l37.2-56c9.1-14 9.8-31.8 1.9-46.5-8.1-14.7-23.4-23.9-40-24zm-198 347c0 13.9-11.3 25.2-25.2 25.2-13.9 0-25.2-11.3-25.2-25.2V220.9c0-13.9 11.3-25.2 25.2-25.2 13.9 0 25.2 11.3 25.2 25.2v212.7zm112 0c0 13.9-11.3 25.2-25.2 25.2-13.9 0-25.2-11.3-25.2-25.2V220.9c0-13.9 11.3-25.2 25.2-25.2 13.9 0 25.2 11.3 25.2 25.2v212.7zM325.8 19.4C309.9 7.1 290.2 0 269.3 0h-26.4c-20.9 0-40.6 7.1-56.5 19.4-11.2 8.7-20.5 20.1-26.9 33.4h193.1c-6.3-13.3-15.6-24.7-26.8-33.4z"
            style={{ fill: "#FF6464" }}
        />
    </svg>
);

/**
 * One field block: a label with breathing room above it, then the field.
 * Plain markup rather than a nested BaseControl, which rendered its label
 * twice inside these panels.
 */
const Field = ({ label, children }) => (
    <div style={{ marginBottom: 20 }}>
        {label && (
            <span
                className="components-base-control__label"
                style={{ display: "block", marginBottom: 8 }}
            >
                {label}
            </span>
        )}
        {children}
    </div>
);

/**
 * Title prefix / suffix share their attribute shape, so one renderer covers
 * both: `base` is "titlePrefix" or "titleSuffix".
 */
const AffixControl = ({ label, base, colorKey, attributes, setItem }) => {
    const type = attributes[`${base}Type`] || "none";
    const imgUrl = attributes[`${base}ImgUrl`];

    return (
        <Field label={label}>
            <ButtonGroup>
                {MEDIA_TYPES.map(({ label: typeLabel, value }, index) => (
                    <Button
                        key={index}
                        isSecondary={type !== value}
                        isPrimary={type === value}
                        onClick={() => setItem({ [`${base}Type`]: value })}
                    >
                        {typeLabel}
                    </Button>
                ))}
            </ButtonGroup>

            {type !== "none" && (
                <div style={{ marginTop: 12 }}>
                    {type === "text" && (
                        <TextControl
                            label={__("Text", "essential-blocks")}
                            value={attributes[`${base}Text`] || ""}
                            onChange={(text) =>
                                setItem({ [`${base}Text`]: text })
                            }
                        />
                    )}

                    {type === "icon" && (
                        <EBIconPicker
                            value={attributes[`${base}Icon`]}
                            onChange={(icon) => setItem({ [`${base}Icon`]: icon })}
                        />
                    )}

                    {type === "image" && !imgUrl && (
                        <MediaUpload
                            onSelect={({ id, url, alt }) =>
                                setItem({
                                    [`${base}ImgUrl`]: url,
                                    [`${base}ImgId`]: id,
                                    [`${base}ImgAlt`]: alt,
                                })
                            }
                            type="image"
                            value={attributes[`${base}ImgId`]}
                            render={({ open }) => (
                                <Button
                                    className="eb-background-control-inspector-panel-img-btn components-button"
                                    label={__("Upload Image", "essential-blocks")}
                                    icon="format-image"
                                    onClick={open}
                                />
                            )}
                        />
                    )}

                    {type === "image" && imgUrl && (
                        <ImageAvatar
                            imageUrl={imgUrl}
                            onDeleteImage={() =>
                                setItem({
                                    [`${base}ImgUrl`]: null,
                                    [`${base}ImgId`]: null,
                                })
                            }
                        />
                    )}

                    {type !== "image" && (
                        <ColorControl
                            label={__("Color", "essential-blocks")}
                            color={attributes[colorKey]}
                            onChange={(color) => setItem({ [colorKey]: color })}
                        />
                    )}

                    <ColorControl
                        label={__("Background Color", "essential-blocks")}
                        color={attributes[`${base}BGColor`]}
                        onChange={(color) =>
                            setItem({ [`${base}BGColor`]: color })
                        }
                    />
                </div>
            )}
        </Field>
    );
};

const AccordionItemsControl = ({ clientId, initialOpen = false }) => {
    // `clientId` is always the parent accordion, whether this is mounted from
    // the parent's sidebar or from a selected item's.
    const { items, accordionType } = useSelect(
        (sel) => {
            const store = sel("core/block-editor");
            return {
                items: store.getBlocks(clientId) || [],
                accordionType: (store.getBlockAttributes(clientId) || {})
                    .accordionType,
            };
        },
        [clientId]
    );
    const { updateBlockAttributes, moveBlockToPosition, removeBlock } =
        useDispatch("core/block-editor");

    // Which row is expanded, and which row the pointer is holding by its
    // handle - `draggable` is only switched on for that row so the fields
    // inside an expanded row stay selectable.
    const [openItem, setOpenItem] = useState(undefined);
    const [handleHeld, setHandleHeld] = useState(undefined);
    const [draggedItem, setDraggedItem] = useState(undefined);

    // Clicking an item in the canvas opens its row here, so the two stay
    // in step.
    const selectedItemId = useSelect(
        (sel) => sel("core/block-editor").getSelectedBlockClientId(),
        []
    );
    useEffect(() => {
        if (
            selectedItemId &&
            items.some((item) => item.clientId === selectedItemId)
        ) {
            setOpenItem(selectedItemId);
        }
    }, [selectedItemId]);

    const addItem = () => {
        const store = select("core/block-editor");
        const parent = store.getBlockAttributes(clientId) || {};
        const inner = [...store.getBlocks(clientId)];
        const count = inner.length;

        inner.push(
            createBlock("accordion-toggle/accordion-item", {
                itemId: String(count + 1),
                title: __(`Accordion title ${count + 1}`, "essential-blocks"),
                inheritedAccordionType: parent.accordionType,
                inheritedTagName: parent.tagName,
                inheritedDisplayIcon: parent.displayIcon,
                inheritedTabIcon: parent.tabIcon,
                inheritedExpandedIcon: parent.expandedIcon,
                parentBlockId: parent.blockId,
            })
        );

        dispatch("core/block-editor")
            .replaceInnerBlocks(clientId, inner)
            .then(() =>
                updateBlockAttributes(clientId, {
                    accordionChildCount: count + 1,
                })
            );
    };

    const onDrop = (toIndex) => {
        if (!draggedItem) return;
        moveBlockToPosition(draggedItem, clientId, clientId, toIndex);
        setDraggedItem(undefined);
        setHandleHeld(undefined);
    };

    return (
        <PanelBody
            title={__("Individual Accordion Item", "essential-blocks")}
            initialOpen={initialOpen}
        >
            <div className="components-base-control">
                <ul
                    className="eb-sortable-accordion-list"
                    style={{ margin: "0 0 16px", padding: 0 }}
                >
                    {items.map((item, index) => {
                        const { attributes } = item;
                        const setItem = (attrs) =>
                            updateBlockAttributes(item.clientId, attrs);
                        const isOpen = openItem === item.clientId;

                        return (
                            <li
                                key={item.clientId}
                                style={{ listStyle: "none", marginBottom: 8 }}
                            >
                                <div
                                    className="drag-helper"
                                    draggable={handleHeld === item.clientId}
                                    onDragStart={() =>
                                        setDraggedItem(item.clientId)
                                    }
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        onDrop(index);
                                    }}
                                    onDragEnd={() => {
                                        setDraggedItem(undefined);
                                        setHandleHeld(undefined);
                                    }}
                                    style={{
                                        opacity:
                                            draggedItem === item.clientId
                                                ? 0.4
                                                : 1,
                                    }}
                                >
                                    <span className="eb-sortable-item eb-accordion-sortable-item">
                                        <span
                                            className="eb-sortable-title eb-accordion-sortable-title"
                                            onClick={() =>
                                                setOpenItem(
                                                    isOpen ? undefined : item.clientId
                                                )
                                            }
                                        >
                                            {attributes.title ||
                                                __(
                                                    "Accordion Item",
                                                    "essential-blocks"
                                                ) + ` ${index + 1}`}
                                        </span>
                                        <span
                                            className="drag-handle"
                                            title={__(
                                                "Drag to reorder",
                                                "essential-blocks"
                                            )}
                                            onMouseDown={() =>
                                                setHandleHeld(item.clientId)
                                            }
                                            onMouseUp={() =>
                                                setHandleHeld(undefined)
                                            }
                                        >
                                            <DragIcon />
                                        </span>
                                        <span
                                            className="eb-social-delete-icon"
                                            style={trashStyle}
                                            title={__("Delete", "essential-blocks")}
                                            onClick={() => removeBlock(item.clientId)}
                                        >
                                            <TrashIcon />
                                        </span>
                                    </span>
                                </div>

                                {isOpen && (
                                    <div
                                        className="settings"
                                        style={{ padding: "16px 0 4px" }}
                                    >
                                        <Field>
                                            <ToggleControl
                                                label={__(
                                                    "Keep it Open by Default",
                                                    "essential-blocks"
                                                )}
                                                checked={!!attributes.clickable}
                                                onChange={() =>
                                                    setItem({
                                                        clickable:
                                                            !attributes.clickable,
                                                    })
                                                }
                                            />
                                        </Field>

                                        <Field>
                                            <TextControl
                                                label={__(
                                                    "Title Text",
                                                    "essential-blocks"
                                                )}
                                                value={attributes.title || ""}
                                                onChange={(title) =>
                                                    setItem({ title })
                                                }
                                            />
                                        </Field>

                                        <AffixControl
                                            label={__(
                                                "Title Prefix",
                                                "essential-blocks"
                                            )}
                                            base="titlePrefix"
                                            colorKey="titlePrefixColor"
                                            attributes={attributes}
                                            setItem={setItem}
                                        />

                                        <AffixControl
                                            label={__(
                                                "Title Suffix",
                                                "essential-blocks"
                                            )}
                                            base="titleSuffix"
                                            colorKey="titleSuffixIconColor"
                                            attributes={attributes}
                                            setItem={setItem}
                                        />

                                        {/* Only the "Accordion With Image"
                                            type uses this. */}
                                        {accordionType === "image" && (
                                            <Field
                                                label={__(
                                                    "Accordion Image",
                                                    "essential-blocks"
                                                )}
                                            >
                                                {!attributes.imageUrl && (
                                                    <MediaUpload
                                                        onSelect={({
                                                            id,
                                                            url,
                                                            alt,
                                                        }) =>
                                                            setItem({
                                                                imageUrl: url,
                                                                imageId: id,
                                                                imageAlt: alt,
                                                            })
                                                        }
                                                        type="image"
                                                        value={attributes.imageId}
                                                        render={({ open }) => (
                                                            <Button
                                                                className="eb-background-control-inspector-panel-img-btn components-button"
                                                                label={__(
                                                                    "Upload Image",
                                                                    "essential-blocks"
                                                                )}
                                                                icon="format-image"
                                                                onClick={open}
                                                            />
                                                        )}
                                                    />
                                                )}
                                                {attributes.imageUrl && (
                                                    <>
                                                        <ImageAvatar
                                                            imageUrl={
                                                                attributes.imageUrl
                                                            }
                                                            onDeleteImage={() =>
                                                                setItem({
                                                                    imageUrl: null,
                                                                    imageId: null,
                                                                })
                                                            }
                                                        />
                                                        <div
                                                            style={{
                                                                marginTop: 12,
                                                            }}
                                                        >
                                                            <TextControl
                                                                label={__(
                                                                    "Alt Text",
                                                                    "essential-blocks"
                                                                )}
                                                                value={
                                                                    attributes.imageAlt ||
                                                                    ""
                                                                }
                                                                onChange={(
                                                                    imageAlt
                                                                ) =>
                                                                    setItem({
                                                                        imageAlt,
                                                                    })
                                                                }
                                                            />
                                                        </div>
                                                    </>
                                                )}
                                            </Field>
                                        )}

                                        <Field>
                                            <ColorControl
                                                label={__(
                                                    "Title Background Color",
                                                    "essential-blocks"
                                                )}
                                                color={attributes.accordionColor}
                                                onChange={(accordionColor) =>
                                                    setItem({ accordionColor })
                                                }
                                            />
                                            <ColorControl
                                                label={__(
                                                    "Title Color",
                                                    "essential-blocks"
                                                )}
                                                color={attributes.titleColor}
                                                onChange={(titleColor) =>
                                                    setItem({ titleColor })
                                                }
                                            />
                                            <ColorControl
                                                label={__(
                                                    "Icon Color",
                                                    "essential-blocks"
                                                )}
                                                color={attributes.iconColor}
                                                onChange={(iconColor) =>
                                                    setItem({ iconColor })
                                                }
                                            />
                                        </Field>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>

                <Button isPrimary icon="plus-alt" onClick={addItem}>
                    {__("Add a New Accordion Item", "essential-blocks")}
                </Button>
            </div>
        </PanelBody>
    );
};

export default AccordionItemsControl;
