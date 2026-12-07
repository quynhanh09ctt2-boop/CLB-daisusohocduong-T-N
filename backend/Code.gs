/* 
 * MÃ NGUỒN BACKEND CHO CỔNG THÔNG TIN TRƯỜNG HỌC
 * ==============================================
 * Phiên bản: 2.0 (Hỗ trợ lưu trữ CLB & Danh mục con)
 */

// --- CẤU HÌNH ---
var CONFIG = {
  FOLDER_NAME: "TVD_Uploads",
  SHEET_USERS: "Users",
  SHEET_POSTS: "Posts",
  SHEET_COMMENTS: "Comments",       // Bình luận bài viết
  SHEET_CLUBS: "Clubs",           // Mới
  SHEET_SUBCATS: "SubCategories"  // Mới
};

/**
 * HÀM CÀI ĐẶT HỆ THỐNG TỰ ĐỘNG
 */
function setupSystem() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = SpreadsheetApp.getUi();
  var currentUserEmail = Session.getActiveUser().getEmail();

  try {
    // 1. TẠO SHEET USERS
    createSheetIfNotExists(ss, CONFIG.SHEET_USERS, ["Email", "Name", "Role", "Created_At", "Avatar", "Class", "BirthDate"], "#0ea5e9");
    
    // Thêm Admin nếu chưa có
    var userSheet = ss.getSheetByName(CONFIG.SHEET_USERS);
    if (userSheet.getLastRow() <= 1) {
       userSheet.appendRow([currentUserEmail, "Super Admin", "ADMIN", new Date(), "", "", ""]);
    }

    // 2. TẠO SHEET POSTS
    createSheetIfNotExists(ss, CONFIG.SHEET_POSTS, ["ID", "JSON_DATA", "Created_At", "Title", "Author"], "#6366f1");

    // 2B. TẠO SHEET COMMENTS
    createSheetIfNotExists(ss, CONFIG.SHEET_COMMENTS, ["ID", "Post_ID", "JSON_DATA", "Created_At", "Author"], "#0284c7");

    // 3. TẠO SHEET CLUBS (Mới)
    createSheetIfNotExists(ss, CONFIG.SHEET_CLUBS, ["ID", "JSON_DATA", "Name", "Updated_At"], "#10b981");

    // 4. TẠO SHEET SUB_CATEGORIES (Mới)
    createSheetIfNotExists(ss, CONFIG.SHEET_SUBCATS, ["ID", "JSON_DATA", "Club_ID", "Name"], "#f43f5e");

    // 5. TẠO FOLDER UPLOAD
    var folderUrl = "";
    var folders = DriveApp.getFoldersByName(CONFIG.FOLDER_NAME);
    if (!folders.hasNext()) {
      var folder = DriveApp.createFolder(CONFIG.FOLDER_NAME);
      folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      folderUrl = folder.getUrl();
    }

    // Xóa sheet mặc định
    var sheet1 = ss.getSheetByName("Sheet1");
    if (sheet1 && sheet1.getLastRow() === 0) ss.deleteSheet(sheet1);

    var msg = "✅ CÀI ĐẶT THÀNH CÔNG (V2.1)!\n\nĐã tạo đủ các bảng: Users, Posts, Comments, Clubs, SubCategories.\nHãy Deploy lại (New Version) để áp dụng.";
    Logger.log(msg);
    try { ui.alert(msg); } catch(e) {}

  } catch (e) {
    Logger.log("Lỗi Setup: " + e.toString());
  }
}

function createSheetIfNotExists(ss, name, headers, color) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground(color).setFontColor("white");
  }
  return sheet;
}

/**
 * API XỬ LÝ YÊU CẦU
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    var data = JSON.parse(e.postData.contents);
    var action = data.action;
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // --- 1. LOGIN ---
    if (action === "LOGIN") {
      var usersSheet = ss.getSheetByName(CONFIG.SHEET_USERS);
      if(!usersSheet) return error("Lỗi: Chưa chạy setupSystem()");

      var inputEmail = String(data.email || "").toLowerCase().replace(/[\s\u00A0]+/g, "");
      if (!inputEmail) return error("Vui lòng nhập email tài khoản.");
      var rows = usersSheet.getDataRange().getValues();
      var user = null;

      for (var i = 1; i < rows.length; i++) {
        var sheetEmail = String(rows[i][0] || "").toLowerCase().replace(/[\s\u00A0]+/g, "");
        if (sheetEmail && sheetEmail === inputEmail) {
          var rawRole = String(rows[i][2] || "").trim().toUpperCase();
          if (rawRole === "LOCKED" || rawRole === "DISABLED" || rawRole === "BLOCKED" || rawRole === "BANNED" || rawRole === "KHOA" || rawRole === "KHÓA" || rawRole === "INACTIVE" || rawRole === "NONE" || rawRole === "FALSE" || rawRole === "0") {
            return error("Tài khoản '" + inputEmail + "' hiện đang bị khóa.");
          }
          var normalizedRole = "MEMBER";
          if (rawRole === "ADMIN" || rawRole === "QUẢN TRỊ" || rawRole === "QUẢN TRỊ VIÊN" || rawRole === "QUAN TRI" || rawRole === "SUPER ADMIN") {
            normalizedRole = "ADMIN";
          } else if (rawRole === "TEACHER" || rawRole === "GV" || rawRole === "GIÁO VIÊN" || rawRole === "GIAO VIEN") {
            normalizedRole = "TEACHER";
          }
          user = {
            email: sheetEmail,
            name: rows[i][1] || "",
            role: normalizedRole,
            avatar: rows[i][4] || "",
            className: rows[i][5] || "",
            birthDate: rows[i][6] ? String(rows[i][6]) : ""
          };
          break;
        }
      }
      if (user) return success({ user: user });
      return error("Email '" + inputEmail + "' chưa được cấp quyền.");
    }

    // --- 1B. UPDATE PROFILE / AVATAR ---
    if (action === "UPDATE_PROFILE" || action === "UPDATE_AVATAR") {
      var usersSheet = ss.getSheetByName(CONFIG.SHEET_USERS);
      if (!usersSheet) return error("Lỗi: Chưa chạy setupSystem()");

      // Đảm bảo đủ cột Avatar, Class, BirthDate
      if (usersSheet.getLastColumn() < 7) {
        usersSheet.getRange(1, 5, 1, 3).setValues([["Avatar", "Class", "BirthDate"]]);
      }

      var targetEmail = String(data.email || "").toLowerCase().trim();
      if (!targetEmail) return error("Thiếu email tài khoản.");

      var rows = usersSheet.getDataRange().getValues();
      var foundRow = -1;
      for (var r = 1; r < rows.length; r++) {
        if (String(rows[r][0] || "").toLowerCase().trim() === targetEmail) {
          foundRow = r + 1;
          break;
        }
      }

      if (foundRow === -1) {
        return error("Email '" + targetEmail + "' chưa được quản trị viên cấp quyền trên trang tính.");
      }

      if (data.name) usersSheet.getRange(foundRow, 2).setValue(data.name);
      if (data.avatarUrl !== undefined) usersSheet.getRange(foundRow, 5).setValue(data.avatarUrl);
      if (data.className !== undefined) usersSheet.getRange(foundRow, 6).setValue(data.className);
      if (data.birthDate !== undefined) usersSheet.getRange(foundRow, 7).setValue(data.birthDate);
      return success({ message: "Profile updated" });
    }

    // --- 2. UPLOAD FILE ---
    if (action === "UPLOAD") {
      var folders = DriveApp.getFoldersByName(CONFIG.FOLDER_NAME);
      var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(CONFIG.FOLDER_NAME);
      var decoded = Utilities.base64Decode(data.base64);
      var blob = Utilities.newBlob(decoded, data.mimeType, data.filename);
      var file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return success({ url: "https://drive.google.com/uc?export=view&id=" + file.getId() });
    }

    // --- 3. POSTS MANAGEMENT ---
    if (action === "ADD_POST") {
      var sheet = createSheetIfNotExists(ss, CONFIG.SHEET_POSTS, ["ID", "JSON_DATA", "Created_At", "Title", "Author"], "#6366f1");
      sheet.appendRow([String(data.post.id), JSON.stringify(data.post), new Date(), data.post.title || "", data.post.authorName || ""]);
      return success({ message: "Saved", post: data.post });
    }

    if (action === "GET_POSTS") {
      return success({ posts: getJsonFromSheet(ss, CONFIG.SHEET_POSTS) });
    }

    if (action === "UPDATE_POST") {
      var postsSheet = createSheetIfNotExists(ss, CONFIG.SHEET_POSTS, ["ID", "JSON_DATA", "Created_At", "Title", "Author"], "#6366f1");
      var post = data.post;
      if (!post || !post.id) return error("Thiếu thông tin bài viết.");

      var targetId = String(post.id);
      var rows = postsSheet.getDataRange().getValues();
      var foundRow = -1;
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === targetId) {
          foundRow = i + 1;
          break;
        }
      }

      if (foundRow !== -1) {
        postsSheet.getRange(foundRow, 2).setValue(JSON.stringify(post));
        postsSheet.getRange(foundRow, 4).setValue(post.title || "");
        postsSheet.getRange(foundRow, 5).setValue(post.authorName || "");
      } else {
        postsSheet.appendRow([targetId, JSON.stringify(post), new Date(), post.title || "", post.authorName || ""]);
      }
      return success({ message: "Updated", post: post });
    }

    if (action === "TOGGLE_LIKE") {
      var postsSheet = createSheetIfNotExists(ss, CONFIG.SHEET_POSTS, ["ID", "JSON_DATA", "Created_At", "Title", "Author"], "#6366f1");
      var targetPostId = String(data.postId || "");
      var targetUserId = String(data.userId || "");
      if (!targetPostId || !targetUserId) return error("Thiếu postId hoặc userId.");

      var rows = postsSheet.getDataRange().getValues();
      var foundRow = -1;
      var postObj = null;
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === targetPostId) {
          foundRow = i + 1;
          try { postObj = JSON.parse(rows[i][1]); } catch (err) { postObj = null; }
          break;
        }
      }

      if (foundRow === -1 || !postObj) return error("Không tìm thấy bài viết.");

      var likedBy = Array.isArray(postObj.likedBy) ? postObj.likedBy.map(String) : [];
      var idx = likedBy.indexOf(targetUserId);
      if (idx === -1) {
        likedBy.push(targetUserId);
      } else {
        likedBy.splice(idx, 1);
      }
      postObj.likedBy = likedBy;
      postObj.likes = likedBy.length;

      postsSheet.getRange(foundRow, 2).setValue(JSON.stringify(postObj));
      return success({ post: postObj });
    }

    if (action === "DELETE_POST") {
      var postsSheet = ss.getSheetByName(CONFIG.SHEET_POSTS);
      var targetPostId = String(data.postId || "");
      if (postsSheet && targetPostId) {
        var rows = postsSheet.getDataRange().getValues();
        for (var i = rows.length - 1; i >= 1; i--) {
          if (String(rows[i][0]) === targetPostId) {
            postsSheet.deleteRow(i + 1);
          }
        }
      }
      var commentsSheet = ss.getSheetByName(CONFIG.SHEET_COMMENTS);
      if (commentsSheet && targetPostId) {
        var cRows = commentsSheet.getDataRange().getValues();
        for (var j = cRows.length - 1; j >= 1; j--) {
          if (String(cRows[j][1]) === targetPostId) {
            commentsSheet.deleteRow(j + 1);
          }
        }
      }
      return success({ message: "Deleted" });
    }

    // --- 3B. COMMENTS MANAGEMENT ---
    if (action === "ADD_COMMENT") {
      var comment = data.comment;
      if (!comment || !comment.postId || !comment.content) return error("Thiếu nội dung bình luận.");

      var commentsSheet = createSheetIfNotExists(ss, CONFIG.SHEET_COMMENTS, ["ID", "Post_ID", "JSON_DATA", "Created_At", "Author"], "#0284c7");
      var commentId = String(comment.id || Date.now());
      var postIdStr = String(comment.postId);
      var normalizedComment = {
        id: commentId,
        postId: postIdStr,
        userId: String(comment.userId || ""),
        userName: comment.userName || "Thành viên",
        userAvatar: comment.userAvatar || "",
        content: String(comment.content),
        createdAt: Number(comment.createdAt) || Date.now()
      };

      commentsSheet.appendRow([
        commentId,
        postIdStr,
        JSON.stringify(normalizedComment),
        new Date(normalizedComment.createdAt),
        normalizedComment.userName
      ]);

      // Cập nhật commentCount trên sheet Posts
      var cRows = commentsSheet.getDataRange().getValues();
      var totalComments = 0;
      for (var c = 1; c < cRows.length; c++) {
        if (String(cRows[c][1]) === postIdStr) totalComments++;
      }

      var postsSheet = ss.getSheetByName(CONFIG.SHEET_POSTS);
      if (postsSheet) {
        var pRows = postsSheet.getDataRange().getValues();
        for (var p = 1; p < pRows.length; p++) {
          if (String(pRows[p][0]) === postIdStr) {
            try {
              var postData = JSON.parse(pRows[p][1]);
              postData.commentCount = totalComments;
              postsSheet.getRange(p + 1, 2).setValue(JSON.stringify(postData));
            } catch (err) {}
            break;
          }
        }
      }

      return success({ comment: normalizedComment, commentCount: totalComments });
    }

    if (action === "GET_COMMENTS") {
      var postIdStr = String(data.postId || "");
      var commentsSheet = ss.getSheetByName(CONFIG.SHEET_COMMENTS);
      if (!commentsSheet || !postIdStr) return success({ comments: [] });

      var rows = commentsSheet.getDataRange().getValues();
      var list = [];
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][1]) === postIdStr && rows[i][2]) {
          try {
            list.push(JSON.parse(rows[i][2]));
          } catch (err) {}
        }
      }
      list.sort(function(a, b) {
        return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
      });
      return success({ comments: list });
    }

    // --- 4. CLUBS & METADATA MANAGEMENT (NEW) ---
    // Lấy toàn bộ danh sách CLB và SubCategories
    if (action === "GET_METADATA") {
      var clubs = getJsonFromSheet(ss, CONFIG.SHEET_CLUBS);
      var subCats = getJsonFromSheet(ss, CONFIG.SHEET_SUBCATS);
      return success({ clubs: clubs, subCategories: subCats });
    }

    // Đồng bộ danh sách CLB (Ghi đè toàn bộ - Phù hợp với số lượng ít < 100 dòng)
    if (action === "SYNC_CLUBS") {
      var sheet = ss.getSheetByName(CONFIG.SHEET_CLUBS);
      if (sheet.getLastRow() > 1) {
        sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
      }
      
      var rows = data.clubs.map(function(c) {
        return [c.id, JSON.stringify(c), c.name, new Date()];
      });
      
      if (rows.length > 0) {
        sheet.getRange(2, 1, rows.length, 4).setValues(rows);
      }
      return success({ message: "Clubs Synced" });
    }

    // Đồng bộ danh sách SubCategories
    if (action === "SYNC_SUBCATS") {
      var sheet = ss.getSheetByName(CONFIG.SHEET_SUBCATS);
      if (sheet.getLastRow() > 1) {
        sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
      }
      
      var rows = data.subCategories.map(function(s) {
        return [s.id, JSON.stringify(s), s.clubId, s.name];
      });
      
      if (rows.length > 0) {
        sheet.getRange(2, 1, rows.length, 4).setValues(rows);
      }
      return success({ message: "SubCategories Synced" });
    }

    return error("Unknown Action");

  } catch (e) {
    return error("Server Error: " + e.toString());
  } finally {
    lock.releaseLock();
  }
}

// Helper đọc cột chứa JSON (Cột index 1 - Cột B)
function getJsonFromSheet(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  var rows = sheet.getDataRange().getValues();
  var result = [];
  for (var i = 1; i < rows.length; i++) {
    try {
      if (rows[i][1]) result.push(JSON.parse(rows[i][1]));
    } catch (e) {}
  }
  return result;
}

function doGet() {
  return success({ message: "CLB Dai So Hoc Duong API Ready" });
}

function success(data) {
  return ContentService.createTextOutput(JSON.stringify(Object.assign({status: 'success'}, data))).setMimeType(ContentService.MimeType.JSON);
}

function error(msg) {
  return ContentService.createTextOutput(JSON.stringify({status: 'error', error: msg})).setMimeType(ContentService.MimeType.JSON);
}