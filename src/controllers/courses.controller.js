const prisma = require('../lib/prisma');
const { HttpError, ok } = require('../utils/http');
const { findSellerForUser, hasCompletedOrder } = require('../utils/marketplace');

// ---------------------------------------------------------------------------
// Access control
// ---------------------------------------------------------------------------

// A course's lessons are visible to: admin, the seller who owns the course
// product, and buyers with a completed order for that product. Everyone else
// gets 403 (per the milestone spec).
async function canAccessCourse(reqUser, course) {
  if (!reqUser) return false;
  if (reqUser.role === 'admin') return true;
  if (reqUser.role === 'seller') {
    const seller = await findSellerForUser(reqUser.id);
    return !!(seller && course.product && seller.id === course.product.sellerId);
  }
  // buyer
  return !!(await hasCompletedOrder(reqUser.id, course.productId));
}

async function findCourse(rawId) {
  const id = parseInt(rawId, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'Invalid course id.', 'VALIDATION_ERROR');
  }
  const course = await prisma.course.findUnique({
    where: { id },
    include: { product: true },
  });
  if (!course) throw new HttpError(404, 'Course not found.', 'NOT_FOUND');
  return course;
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

// GET /api/courses — public. Lists published course products with lesson counts.
async function listCourses(req, res) {
  const products = await prisma.product.findMany({
    where: { category: 'course', status: 'published' },
    include: {
      course: { include: { lessons: { select: { id: true } } } },
      seller: { select: { id: true, businessName: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  ok(
    res,
    products.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      price: p.price,
      previewUrl: p.previewUrl,
      createdAt: p.createdAt,
      seller: p.seller ? { businessName: p.seller.businessName } : null,
      course: p.course
        ? {
            id: p.course.id,
            totalLessons: p.course.totalLessons,
            lessonCount: p.course.lessons.length,
          }
        : null,
    }))
  );
}

// GET /api/courses/:id/lessons — buyer with access | owning seller | admin.
async function listLessons(req, res) {
  const course = await findCourse(req.params.id);
  if (!(await canAccessCourse(req.user, course))) {
    throw new HttpError(
      403,
      'You need to purchase this course to access its lessons.',
      'ACCESS_DENIED'
    );
  }

  const lessons = await prisma.lesson.findMany({
    where: { courseId: course.id },
    select: { id: true, title: true, videoUrl: true, durationSeconds: true, lessonOrder: true },
    orderBy: { lessonOrder: 'asc' },
  });
  ok(res, lessons);
}

// GET /api/courses/:id/lessons/:lessonId — same access rule, lesson detail.
async function getLesson(req, res) {
  const course = await findCourse(req.params.id);
  if (!(await canAccessCourse(req.user, course))) {
    throw new HttpError(
      403,
      'You need to purchase this course to access its lessons.',
      'ACCESS_DENIED'
    );
  }

  const lessonId = parseInt(req.params.lessonId, 10);
  if (!Number.isInteger(lessonId) || lessonId <= 0) {
    throw new HttpError(400, 'Invalid lesson id.', 'VALIDATION_ERROR');
  }
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, courseId: course.id },
  });
  if (!lesson) throw new HttpError(404, 'Lesson not found.', 'NOT_FOUND');
  ok(res, lesson);
}

module.exports = { listCourses, listLessons, getLesson };
