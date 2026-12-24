const prisma = require("../config/prisma");

const {
    uploadFile,
    deleteFile,
    getPublicUrl,
    getSignedUrl,
} = require("../services/storage.service");

const PROFILE_IMAGE_BUCKET = "profile-images";

const getPublicProfile = async (userId) => {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
            createdAt: true,
        },
    });
    if (!user) return null;

    if (user.role === "FREELANCER") {
        const profile = await getFreelancerProfile(userId);
        const [reviewStats, completedProjectCount] = await Promise.all([
            prisma.review.aggregate({
                where: { revieweeId: userId },
                _avg: { rating: true },
                _count: { _all: true },
            }),
            prisma.contract.count({
                where: { freelancerId: userId, status: "COMPLETED" },
            }),
        ]);
        return {
            user,
            role: user.role,
            profile: profile ? {
                headline: profile.headline,
                bio: profile.bio,
                location: profile.location,
                skills: profile.skills,
                profileImageUrl: profile.profileImageUrl,
                experiences: profile.experiences.map(({ jobTitle, company, location, description, startDate, endDate, isCurrent }) => ({ jobTitle, company, location, description, startDate, endDate, isCurrent })),
                educations: profile.educations.map(({ institution, degree, fieldOfStudy, startDate, endDate, description }) => ({ institution, degree, fieldOfStudy, startDate, endDate, description })),
                certifications: await Promise.all(profile.certifications.map(async (item) => ({
                    name: item.name,
                    issuingOrganization: item.issuingOrganization,
                    issueDate: item.issueDate,
                    expiryDate: item.expiryDate,
                    description: item.description,
                    credentialId: item.credentialId,
                    credentialUrl: item.credentialUrl,
                    certificateDownloadUrl: item.certificateUrl
                        ? await getSignedUrl("certificates", item.certificateUrl)
                        : null,
                }))),
                portfolioItems: await Promise.all(profile.portfolioItems.map(async (item) => ({
                    title: item.title,
                    description: item.description,
                    projectUrl: item.projectUrl,
                    technologies: item.technologies,
                    fileDownloadUrl: item.fileUrl
                        ? await getSignedUrl("portfolio-files", item.fileUrl)
                        : null,
                }))),
                averageRating: reviewStats._avg.rating,
                reviewCount: reviewStats._count._all,
                completedProjectCount,
            } : null,
        };
    }

    const profile = await getClientProfile(userId);
    const [projects, projectCount, completedProjectCount, reviewStats] = await Promise.all([
        prisma.job.findMany({
            where: { clientId: userId, status: "OPEN" },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
                title: true,
                status: true,
                createdAt: true,
                category: { select: { name: true } },
            },
        }),
        prisma.job.count({ where: { clientId: userId } }),
        prisma.job.count({ where: { clientId: userId, status: "COMPLETED" } }),
        prisma.review.aggregate({
            where: { revieweeId: userId },
            _avg: { rating: true },
            _count: { _all: true },
        }),
    ]);
    return {
        user,
        role: user.role,
        profile: {
            companyName: profile?.companyName || null,
            location: profile?.location || null,
            website: profile?.website || null,
            bio: profile?.bio || null,
            profileImageUrl: profile?.profileImageUrl || null,
            projects,
            projectCount,
            completedProjectCount,
            averageRating: reviewStats._avg.rating,
            reviewCount: reviewStats._count._all,
        },
    };
};


const getFreelancerProfile = async (userId) => {
    const profile = await prisma.freelancerProfile.findUnique({
        where: {
            userId,
        },
        include: {
            experiences: true,
            educations: true,
            certifications: true,
            portfolioItems: true,
        },
    });

    if (!profile) {
        return null;
    }

    return {
        ...profile,
        profileImageUrl: profile.profileImageUrl
            ? getPublicUrl(PROFILE_IMAGE_BUCKET, profile.profileImageUrl)
            : null,
    };
};

const createFreelancerProfile = async (userId, profileData, file) => {
    const {
        headline,
        bio,
        location,
        hourlyRate,
        skills,
    } = profileData;

    const parsedSkills = Array.isArray(skills)
        ? skills
        : typeof skills === "string"
            ? skills.split(",").map(skill => skill.trim()).filter(Boolean)
            : [];

    const parsedHourlyRate = hourlyRate === undefined || hourlyRate === ""
        ? null
        : Number(hourlyRate);

    let imagePath = null;

    try {
        // Upload profile image if provided
        if (file) {
            const safeFileName = file.originalname.replace(
                /[^a-zA-Z0-9.-]/g,
                "_"
            );

            const filePath = `freelancers/${userId}/${Date.now()}-${safeFileName}`;

            imagePath = await uploadFile(
                PROFILE_IMAGE_BUCKET,
                filePath,
                file
            );
        }

        const profile = await prisma.freelancerProfile.create({
            data: {
                userId,
                headline,
                bio,
                location,
                hourlyRate: parsedHourlyRate,
                skills: parsedSkills,
                profileImageUrl: imagePath,
            },
        });

        return {
            ...profile,
            profileImageUrl: imagePath
                ? getPublicUrl(PROFILE_IMAGE_BUCKET, imagePath)
                : null,
        };

    } catch (error) {

        // Clean up uploaded image if profile creation fails
        if (imagePath) {
            try {
                await deleteFile(PROFILE_IMAGE_BUCKET, imagePath);
            } catch (cleanupError) {
                console.error(
                    "Failed to delete uploaded profile image:",
                    cleanupError
                );
            }
        }

        if (error.code === "P2002") {
            const conflictError = new Error(
                "Freelancer profile already exists"
            );
            conflictError.statusCode = 409;
            throw conflictError;
        }

        throw error;
    }
};


const updateFreelancerProfile = async (userId, profileData, file) => {
    const {
        headline,
        bio,
        location,
        hourlyRate,
        skills,
    } = profileData;

    const parsedSkills = skills === undefined
        ? undefined
        : Array.isArray(skills)
            ? skills
            : typeof skills === "string"
                ? skills.split(",").map(skill => skill.trim()).filter(Boolean)
                : [];

    const parsedHourlyRate = hourlyRate === undefined
        ? undefined
        : hourlyRate === ""
            ? null
            : Number(hourlyRate);

    let newImagePath = null;

    try {
        const existingProfile = await prisma.freelancerProfile.findUnique({
            where: { userId },
        });

        if (!existingProfile) {
            const notFoundError = new Error("Freelancer profile not found");
            notFoundError.statusCode = 404;
            throw notFoundError;
        }

        // Upload new image if provided
        if (file) {
            const safeFileName = file.originalname.replace(
                /[^a-zA-Z0-9.-]/g,
                "_"
            );

            const filePath = `freelancers/${userId}/${Date.now()}-${safeFileName}`;

            newImagePath = await uploadFile(
                PROFILE_IMAGE_BUCKET,
                filePath,
                file
            );
        }

        const profile = await prisma.freelancerProfile.update({
            where: { userId },
            data: {
                headline,
                bio,
                location,
                ...(parsedHourlyRate !== undefined && {
                    hourlyRate: parsedHourlyRate,
                }),
                ...(parsedSkills !== undefined && {
                    skills: parsedSkills,
                }),
                ...(newImagePath && {
                    profileImageUrl: newImagePath,
                }),
            },
        });

        // Delete old image only after database update succeeds
        if (newImagePath && existingProfile.profileImageUrl) {
            try {
                await deleteFile(
                    PROFILE_IMAGE_BUCKET,
                    existingProfile.profileImageUrl
                );
            } catch (cleanupError) {
                console.error(
                    "Failed to delete old profile image:",
                    cleanupError
                );
            }
        }

        return {
            ...profile,
            profileImageUrl: profile.profileImageUrl
                ? getPublicUrl(
                    PROFILE_IMAGE_BUCKET,
                    profile.profileImageUrl
                )
                : null,
        };

    } catch (error) {

        // Clean up new image if the update fails
        if (newImagePath) {
            try {
                await deleteFile(PROFILE_IMAGE_BUCKET, newImagePath);
            } catch (cleanupError) {
                console.error(
                    "Failed to delete new profile image:",
                    cleanupError
                );
            }
        }

        if (error.code === "P2025") {
            const notFoundError = new Error("Freelancer profile not found");
            notFoundError.statusCode = 404;
            throw notFoundError;
        }

        throw error;
    }
};

const getClientProfile = async (userId) => {
    const profile = await prisma.clientProfile.findUnique({
        where: {
            userId,
        },
        include: {
            user: {
                select: {
                    firstName: true,
                    lastName: true,
                    email: true,
                    phone: true,
                },
            },
        },
    });

    if (!profile) {
        return null;
    }

    return {
        ...profile,
        profileImageUrl: profile.profileImageUrl
            ? getPublicUrl(PROFILE_IMAGE_BUCKET, profile.profileImageUrl)
            : null,
    };
};


const createClientProfile = async (userId, profileData, file) => {
    const {
        companyName,
        location,
        website,
        bio,
        phone,
    } = profileData;

        // Validate website URL if provided
    if (website !== undefined && website.trim() !== "") {
        try {
            const url = new URL(website);

            if (!["http:", "https:"].includes(url.protocol)) {
                throw new Error();
            }
        } catch {
            const validationError = new Error(
                "Please provide a valid website URL"
            );
            validationError.statusCode = 400;
            throw validationError;
        }
    }

    let imagePath = null;

    try {
        // Upload profile image if provided
        if (file) {
            const safeFileName = file.originalname.replace(
                /[^a-zA-Z0-9.-]/g,
                "_"
            );

            const filePath = `clients/${userId}/${Date.now()}-${safeFileName}`;

            imagePath = await uploadFile(
                PROFILE_IMAGE_BUCKET,
                filePath,
                file
            );
        }

        const profile = await prisma.$transaction(async (tx) => {

            // Update user's phone number if provided
            if (phone !== undefined) {
                await tx.user.update({
                    where: { id: userId },
                    data: {
                        phone: phone.trim() || null,
                    },
                });
            }

            // Create client profile
            return await tx.clientProfile.create({
                data: {
                    userId,
                    companyName,
                    location,
                    website,
                    bio,
                    profileImageUrl: imagePath,
                },
                include: {
                    user: {
                        select: {
                            firstName: true,
                            lastName: true,
                            email: true,
                            phone: true,
                        },
                    },
                },
            });
        });

        return {
            ...profile,
            profileImageUrl: imagePath
                ? getPublicUrl(PROFILE_IMAGE_BUCKET, imagePath)
                : null,
        };

    } catch (error) {

        // Clean up uploaded image if profile creation fails
        if (imagePath) {
            try {
                await deleteFile(PROFILE_IMAGE_BUCKET, imagePath);
            } catch (cleanupError) {
                console.error(
                    "Failed to delete uploaded profile image:",
                    cleanupError
                );
            }
        }

        if (error.code === "P2002") {
            const target = String(error.meta?.target || "").toLowerCase();

            const conflictError = new Error(
                target.includes("phone")
                    ? "Phone number is already in use"
                    : "Client profile already exists"
            );

            conflictError.statusCode = 409;
            throw conflictError;
        }

        throw error;
    }
};

const updateClientProfile = async (userId, profileData, file) => {
    const {
        companyName,
        location,
        website,
        bio,
        phone,
    } = profileData;

      // Validate website URL if provided
    if (website !== undefined && website.trim() !== "") {
        try {
            const url = new URL(website);
   
            if (!["http:", "https:"].includes(url.protocol)) {
                throw new Error();
            }
        } catch {
            const validationError = new Error(
                "Please provide a valid website URL"
            );
            validationError.statusCode = 400;
            throw validationError;
        }
    }

    let newImagePath = null;

    try {
        const existingProfile = await prisma.clientProfile.findUnique({
            where: { userId },
        });

        if (!existingProfile) {
            const notFoundError = new Error("Client profile not found");
            notFoundError.statusCode = 404;
            throw notFoundError;
        }

        // Upload new image if provided
        if (file) {
            const safeFileName = file.originalname.replace(
                /[^a-zA-Z0-9.-]/g,
                "_"
            );

            const filePath = `clients/${userId}/${Date.now()}-${safeFileName}`;

            newImagePath = await uploadFile(
                PROFILE_IMAGE_BUCKET,
                filePath,
                file
            );
        }

        const profile = await prisma.$transaction(async (tx) => {

            // Update user's phone number if provided
            if (phone !== undefined) {
                await tx.user.update({
                    where: { id: userId },
                    data: {
                        phone: phone.trim() || null,
                    },
                });
            }

            // Update client profile
            return await tx.clientProfile.update({
                where: { userId },
                data: {
                    companyName,
                    location,
                    website,
                    bio,
                    ...(newImagePath && {
                        profileImageUrl: newImagePath,
                    }),
                },
                include: {
                    user: {
                        select: {
                            firstName: true,
                            lastName: true,
                            email: true,
                            phone: true,
                        },
                    },
                },
            });
        });

        // Delete previous image only after database update succeeds
        if (newImagePath && existingProfile.profileImageUrl) {
            try {
                await deleteFile(
                    PROFILE_IMAGE_BUCKET,
                    existingProfile.profileImageUrl
                );
            } catch (cleanupError) {
                console.error(
                    "Failed to delete old profile image:",
                    cleanupError
                );
            }
        }

        return {
            ...profile,
            profileImageUrl: profile.profileImageUrl
                ? getPublicUrl(
                    PROFILE_IMAGE_BUCKET,
                    profile.profileImageUrl
                )
                : null,
        };

    } catch (error) {

        // Clean up new image if the update fails
        if (newImagePath) {
            try {
                await deleteFile(PROFILE_IMAGE_BUCKET, newImagePath);
            } catch (cleanupError) {
                console.error(
                    "Failed to delete new profile image:",
                    cleanupError
                );
            }
        }

        if (error.code === "P2002") {
            const conflictError = new Error(
                "Phone number is already in use"
            );
            conflictError.statusCode = 409;
            throw conflictError;
        }

        throw error;
    }
};


module.exports = {
    getPublicProfile,
    getFreelancerProfile,
    createFreelancerProfile,
    updateFreelancerProfile,
    getClientProfile,
    createClientProfile,
    updateClientProfile,
};
