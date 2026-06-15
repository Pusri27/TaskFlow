#include "WorkspaceController.h"
#include <json/json.h>
#include <mutex>
#include <algorithm>
#include <cctype>

static std::mutex g_teamMutex;
static std::unordered_map<std::string, std::vector<Json::Value>> g_workspaceTeams;
static std::unordered_map<std::string, Json::Value> g_workspaceIssues;
static bool g_initialized = false;

static void initTeamsIfNeeded() {
    if (g_initialized) return;
    g_initialized = true;

    // Seed admin_lead workspace with admin_lead (Owner) & maria_qa
    Json::Value adminOwner;
    adminOwner["username"] = "admin_lead (Owner)";
    adminOwner["role"] = "Project Owner";
    adminOwner["avatar"] = "A";

    Json::Value mariaMember;
    mariaMember["username"] = "maria_qa";
    mariaMember["role"] = "Member";
    mariaMember["avatar"] = "M";

    g_workspaceTeams["admin_lead"].push_back(adminOwner);
    g_workspaceTeams["admin_lead"].push_back(mariaMember);
}

static std::string toLower(const std::string &str) {
    std::string lowerStr = str;
    std::transform(lowerStr.begin(), lowerStr.end(), lowerStr.begin(),
                   [](unsigned char c){ return std::tolower(c); });
    return lowerStr;
}

void WorkspaceController::getTeamMembers(const drogon::HttpRequestPtr &req,
                                         std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    std::lock_guard<std::mutex> lock(g_teamMutex);
    initTeamsIfNeeded();

    std::string owner = req->getParameter("owner");
    if (owner.empty()) owner = "admin_lead";
    owner = toLower(owner);

    Json::Value root(Json::arrayValue);

    auto it = g_workspaceTeams.find(owner);
    if (it != g_workspaceTeams.end()) {
        for (const auto &m : it->second) {
            root.append(m);
        }
    } else {
        // Default solo owner
        Json::Value defaultOwner;
        std::string avatar = owner.empty() ? "U" : std::string(1, std::toupper(owner[0]));
        defaultOwner["username"] = owner + " (Owner)";
        defaultOwner["role"] = "Project Owner";
        defaultOwner["avatar"] = avatar;
        root.append(defaultOwner);
        g_workspaceTeams[owner].push_back(defaultOwner);
    }

    auto resp = drogon::HttpResponse::newHttpJsonResponse(root);
    resp->setStatusCode(drogon::k200OK);
    callback(resp);
}

void WorkspaceController::addTeamMember(const drogon::HttpRequestPtr &req,
                                        std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    std::lock_guard<std::mutex> lock(g_teamMutex);
    initTeamsIfNeeded();

    auto json = req->getJsonObject();
    if (!json || !(*json).isMember("owner") || !(*json).isMember("member")) {
        Json::Value err;
        err["error"] = "Invalid payload. 'owner' and 'member' required.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k400BadRequest);
        callback(resp);
        return;
    }

    std::string owner = toLower((*json)["owner"].asString());
    std::string member = (*json)["member"].asString();
    std::string role = json->isMember("role") ? (*json)["role"].asString() : "Member";

    auto &team = g_workspaceTeams[owner];
    if (team.empty()) {
        Json::Value defaultOwner;
        std::string avatar = owner.empty() ? "U" : std::string(1, std::toupper(owner[0]));
        defaultOwner["username"] = owner + " (Owner)";
        defaultOwner["role"] = "Project Owner";
        defaultOwner["avatar"] = avatar;
        team.push_back(defaultOwner);
    }

    // Check if already in team
    bool exists = false;
    for (const auto &m : team) {
        std::string u = m["username"].asString();
        if (toLower(u).rfind(toLower(member), 0) == 0) {
            exists = true;
            break;
        }
    }

    if (!exists) {
        Json::Value newMember;
        std::string avatar = member.empty() ? "M" : std::string(1, std::toupper(member[0]));
        newMember["username"] = member;
        newMember["role"] = role;
        newMember["avatar"] = avatar;
        team.push_back(newMember);
    }

    Json::Value root(Json::arrayValue);
    for (const auto &m : team) root.append(m);

    auto resp = drogon::HttpResponse::newHttpJsonResponse(root);
    resp->setStatusCode(drogon::k200OK);
    callback(resp);
}

void WorkspaceController::removeTeamMember(const drogon::HttpRequestPtr &req,
                                           std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    std::lock_guard<std::mutex> lock(g_teamMutex);
    initTeamsIfNeeded();

    auto json = req->getJsonObject();
    if (!json || !(*json).isMember("owner") || !(*json).isMember("member")) {
        Json::Value err;
        err["error"] = "Invalid payload. 'owner' and 'member' required.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k400BadRequest);
        callback(resp);
        return;
    }

    std::string owner = toLower((*json)["owner"].asString());
    std::string member = toLower((*json)["member"].asString());

    auto &team = g_workspaceTeams[owner];
    team.erase(std::remove_if(team.begin(), team.end(), [&](const Json::Value &m) {
        std::string uname = toLower(m["username"].asString());
        return uname.rfind(member, 0) == 0 && m["role"].asString() != "Project Owner";
    }), team.end());

    Json::Value root(Json::arrayValue);
    for (const auto &m : team) root.append(m);

    auto resp = drogon::HttpResponse::newHttpJsonResponse(root);
    resp->setStatusCode(drogon::k200OK);
    callback(resp);
}

void WorkspaceController::getUserInvites(const drogon::HttpRequestPtr &req,
                                         std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    std::lock_guard<std::mutex> lock(g_teamMutex);
    initTeamsIfNeeded();

    std::string username = req->getParameter("username");
    username = toLower(username);

    Json::Value root(Json::arrayValue);

    for (const auto &pair : g_workspaceTeams) {
        const std::string &owner = pair.first;
        if (owner == username) continue;

        for (const auto &m : pair.second) {
            std::string uname = toLower(m["username"].asString());
            if (uname.rfind(username, 0) == 0) {
                root.append(owner);
                break;
            }
        }
    }

    auto resp = drogon::HttpResponse::newHttpJsonResponse(root);
    resp->setStatusCode(drogon::k200OK);
    callback(resp);
}

void WorkspaceController::getIssues(const drogon::HttpRequestPtr &req,
                                    std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    std::lock_guard<std::mutex> lock(g_teamMutex);

    std::string owner = req->getParameter("owner");
    if (owner.empty()) owner = "admin_lead";
    // lowercase
    std::transform(owner.begin(), owner.end(), owner.begin(), [](unsigned char c){ return std::tolower(c); });

    auto it = g_workspaceIssues.find(owner);
    if (it != g_workspaceIssues.end() && it->second.isArray() && it->second.size() > 0) {
        auto resp = drogon::HttpResponse::newHttpJsonResponse(it->second);
        resp->setStatusCode(drogon::k200OK);
        callback(resp);
    } else {
        Json::Value empty(Json::arrayValue);
        auto resp = drogon::HttpResponse::newHttpJsonResponse(empty);
        resp->setStatusCode(drogon::k200OK);
        callback(resp);
    }
}

void WorkspaceController::saveIssues(const drogon::HttpRequestPtr &req,
                                     std::function<void(const drogon::HttpResponsePtr &)> &&callback) {
    std::lock_guard<std::mutex> lock(g_teamMutex);

    auto json = req->getJsonObject();
    if (!json || !(*json).isMember("owner") || !(*json).isMember("issues")) {
        Json::Value err;
        err["error"] = "Invalid payload. 'owner' and 'issues' required.";
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k400BadRequest);
        callback(resp);
        return;
    }

    std::string owner = (*json)["owner"].asString();
    std::transform(owner.begin(), owner.end(), owner.begin(), [](unsigned char c){ return std::tolower(c); });

    g_workspaceIssues[owner] = (*json)["issues"];

    Json::Value ok;
    ok["status"] = "ok";
    auto resp = drogon::HttpResponse::newHttpJsonResponse(ok);
    resp->setStatusCode(drogon::k200OK);
    callback(resp);
}
