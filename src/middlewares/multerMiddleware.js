import multer from "multer";
import fs from "fs";

const documentUploadStorageV1 = multer.diskStorage({
    destination: async function (req, file, cb) {
        await fs.mkdirSync(`./media/${req.params?.Master}`, { recursive: true });
        cb(null, `./media/${req.params?.Master}/`);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '_' + file.originalname);
    }
});

export const DocUploadV1 = multer({
    storage: documentUploadStorageV1,
    limits: { fileSize: 1 * 1024 * 1024 * 1024 }  // 1GB
}).fields([
    { name: 'FileName', maxCount: 100 }
]);


// New upload function for Meta Signup documents
const documentUploadStorageV2 = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = "./media/MetaDocument";

        fs.mkdirSync(uploadPath, { recursive: true });

        cb(null, uploadPath);
    },

    filename: function (req, file, cb) {
        cb(null, Date.now() + '_' + file.originalname);
    }
});

export const DocUploadV2 = multer({
    storage: documentUploadStorageV2,
    limits: { fileSize: 1 * 1024 * 1024 * 1024 }
}).fields([
    { name: 'FileName', maxCount: 100 }
]);