/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { RefObject } from "react";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { ACCEPTED_AVATAR_IMAGE_MIME_TYPES_FOR_REACT_DROPZONE, MAX_FILE_SIZE } from "@plane/constants";
import { Button } from "@makeplane/propel/components/button";
import { ImageOutline } from "@makeplane/propel/icons";
import { cn, getFileURL } from "@plane/utils";
import { PictureCropper } from "./picture-cropper";
import type { TPictureCropperHandle } from "./picture-cropper";

type Props = {
  file: File | null;
  onFile: (file: File | null) => void;
  /** Address of the picture that is saved now */
  value: string | null;
  shape: "circle" | "square";
  disabled: boolean;
  cropper: RefObject<TPictureCropperHandle | null>;
};

/** Choose a picture or drop one anywhere here, then put it in place. */
export function PictureField(props: Props) {
  const { file, onFile, value, shape, disabled, cropper } = props;
  // states
  const [isUnreadable, setIsUnreadable] = useState(false);

  const { getRootProps, getInputProps, isDragActive, fileRejections, open } = useDropzone({
    onDrop: (accepted) => {
      setIsUnreadable(false);
      if (accepted[0]) onFile(accepted[0]);
    },
    accept: ACCEPTED_AVATAR_IMAGE_MIME_TYPES_FOR_REACT_DROPZONE,
    maxSize: MAX_FILE_SIZE,
    multiple: false,
    noClick: true,
    noKeyboard: true,
    disabled,
  });

  const rejection = fileRejections[0]?.errors[0]?.code;
  let problem: string | undefined;
  if (rejection === "file-too-large") problem = "The image size cannot exceed 5 MB.";
  else if (rejection) problem = "Please upload a file in a valid format.";
  else if (isUnreadable) problem = "This picture can't be opened. Please choose another one.";

  return (
    <div {...getRootProps({ tabIndex: -1 })} className="relative flex flex-col items-center gap-3 outline-none">
      <input {...getInputProps()} />
      {file ? (
        <PictureCropper
          file={file}
          shape={shape}
          disabled={disabled}
          handle={cropper}
          onUnreadable={() => {
            setIsUnreadable(true);
            onFile(null);
          }}
        />
      ) : (
        <button
          type="button"
          onClick={open}
          className={cn(
            "relative grid aspect-square w-full max-w-[clamp(10rem,33dvh,20rem)] place-items-center overflow-hidden rounded-lg text-center focus-visible:ring-2 focus-visible:ring-accent-strong focus-visible:outline-none",
            value ? "bg-layer-2" : "border-2 border-dashed border-subtle hover:bg-layer-transparent-hover"
          )}
        >
          {value ? (
            <img
              src={getFileURL(value)}
              alt="Saved now"
              className={cn("size-full object-cover", shape === "circle" && "rounded-full")}
            />
          ) : (
            <span className="flex flex-col items-center gap-2 text-body-xs-medium text-secondary">
              <ImageOutline className="size-12" />
              Drop a picture here, or click to choose
            </span>
          )}
        </button>
      )}
      {(file || value) && (
        <Button
          type="button"
          variant="secondary"
          size="md"
          stretch="auto"
          label={file ? "Choose another" : "Change picture"}
          onClick={open}
          disabled={disabled}
        />
      )}
      {problem && <p className="text-body-xs-regular text-danger-primary">{problem}</p>}
      <p className="text-center text-body-xs-regular text-secondary">
        {file
          ? "Drag the picture to move it. Use the slider, the wheel or two fingers to zoom."
          : "JPG, PNG or WebP, up to 5 MB"}
      </p>
      {isDragActive && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-lg border-2 border-dashed border-accent-strong bg-surface-1/90 text-body-sm-medium text-primary">
          Drop the picture here
        </div>
      )}
    </div>
  );
}
