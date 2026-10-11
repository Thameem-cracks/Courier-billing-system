import multer from "multer";

// =====================================================
// MEMORY STORAGE
// =====================================================
//
// Keep the image temporarily in memory.
// The controller will upload the buffer to Cloudinary.
//
// This gives us better control over:
// - Cloudinary errors
// - Logo replacement
// - Cleanup
// - Error messages
// =====================================================

const storage = multer.memoryStorage();

// =====================================================
// FILE FILTER
// =====================================================

const fileFilter = (
  req,
  file,
  callback
) => {
  const allowedTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
  ];

  if (
    allowedTypes.includes(
      file.mimetype
    )
  ) {
    callback(null, true);
    return;
  }

  const error = new Error(
    "Only JPG, JPEG, PNG and WEBP images are allowed."
  );

  error.code =
    "INVALID_FILE_TYPE";

  callback(error, false);
};

// =====================================================
// MULTER CONFIGURATION
// =====================================================

const courierLogoUpload =
  multer({
    storage,

    fileFilter,

    limits: {
      fileSize:
        5 * 1024 * 1024,
    },
  });

export default courierLogoUpload;