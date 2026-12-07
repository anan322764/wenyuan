import { collegeCourses } from './college.js'
import { highSchoolCourses } from './high-school.js'
import { postgradCourses } from './postgrad.js'

/** 内容以代码为准，server/db.js 启动时会整表重建 */
export const courses = [...highSchoolCourses, ...collegeCourses, ...postgradCourses]
