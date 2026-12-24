const express = require("express");

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");

const { uploadCertificate, uploadPortfolio, uploadProfileImage } = require("../middleware/upload.middleware");

const { getPublicProfileController, getMyFreelancerProfile, createMyFreelancerProfile, updateMyFreelancerProfile,
        getMyClientProfile, createMyClientProfile, updateMyClientProfile } = require("./profile.controller");
const { getMyExperiences, createMyExperience, updateMyExperience, deleteMyExperience } = require("./experience.controller");
const { getMyEducations, createMyEducation, updateMyEducation, deleteMyEducation } = require("./education.controller");
const { getMyCertifications, createMyCertification, updateMyCertification, deleteMyCertification } = require("./certification.controller");
const { getMyPortfolio, createMyPortfolioItem, updateMyPortfolioItem, deleteMyPortfolioItem } = require("./portfolio.controller");

const router = express.Router();

router.get("/public/:userId", authenticate, getPublicProfileController);

router.get(
    "/freelancer/me",
    authenticate,
    authorize("FREELANCER"),
    getMyFreelancerProfile
);

router.post(
    "/freelancer/me",
    authenticate,
    authorize("FREELANCER"),
    uploadProfileImage.single("profileImage"),
    createMyFreelancerProfile
);

router.put(
    "/freelancer/me",
    authenticate,
    authorize("FREELANCER"),
    uploadProfileImage.single("profileImage"),
    updateMyFreelancerProfile
);

router.get(
    "/freelancer/experiences",
    authenticate,
    authorize("FREELANCER"),
    getMyExperiences
);

router.post(
    "/freelancer/experiences",
    authenticate,
    authorize("FREELANCER"),
    createMyExperience
);

router.put(
    "/freelancer/experiences/:id",
    authenticate,
    authorize("FREELANCER"),
    updateMyExperience
);

router.delete(
    "/freelancer/experiences/:id",
    authenticate,
    authorize("FREELANCER"),
    deleteMyExperience
);

router.get(
    "/freelancer/educations",
    authenticate,
    authorize("FREELANCER"),
    getMyEducations
);

router.post(
    "/freelancer/educations",
    authenticate,
    authorize("FREELANCER"),
    createMyEducation
);

router.put(
    "/freelancer/educations/:id",
    authenticate,
    authorize("FREELANCER"),
    updateMyEducation
);

router.delete(
    "/freelancer/educations/:id",
    authenticate,
    authorize("FREELANCER"),
    deleteMyEducation
);

// Certification
router.get(
    "/freelancer/certifications",
    authenticate,
    authorize("FREELANCER"),
    getMyCertifications
);

router.post(
    "/freelancer/certifications",
    authenticate,
    authorize("FREELANCER"),
    uploadCertificate.single("certificate"),
    createMyCertification
);

router.put(
    "/freelancer/certifications/:id",
    authenticate,
    authorize("FREELANCER"),
    uploadCertificate.single("certificate"),
    updateMyCertification
);

router.delete(
    "/freelancer/certifications/:id",
    authenticate,
    authorize("FREELANCER"),
    deleteMyCertification
);

// Portfolio
router.get(
    "/freelancer/portfolio",
    authenticate,
    authorize("FREELANCER"),
    getMyPortfolio
);

router.post(
    "/freelancer/portfolio",
    authenticate,
    authorize("FREELANCER"),
    uploadPortfolio.single("file"),
    createMyPortfolioItem
);

router.put(
    "/freelancer/portfolio/:id",
    authenticate,
    authorize("FREELANCER"),
    uploadPortfolio.single("file"),
    updateMyPortfolioItem
);

router.delete(
    "/freelancer/portfolio/:id",
    authenticate,
    authorize("FREELANCER"),
    deleteMyPortfolioItem
);

// Client 
router.get(
    "/client/me",
    authenticate,
    authorize("CLIENT"),
    getMyClientProfile
);

router.post(
    "/client/me",
    authenticate,
    authorize("CLIENT"),
    uploadProfileImage.single("profileImage"),
    createMyClientProfile
);

router.put(
    "/client/me",
    authenticate,
    authorize("CLIENT"),
    uploadProfileImage.single("profileImage"),
    updateMyClientProfile
);

module.exports = router;
