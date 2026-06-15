#pragma once

#include <drogon/HttpController.h>
#include <functional>
#include <mutex>
#include <unordered_map>
#include <vector>
#include <string>

class WorkspaceController : public drogon::HttpController<WorkspaceController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(WorkspaceController::getTeamMembers, "/api/v1/workspaces/team", drogon::Get);
    ADD_METHOD_TO(WorkspaceController::addTeamMember, "/api/v1/workspaces/team", drogon::Post);
    ADD_METHOD_TO(WorkspaceController::removeTeamMember, "/api/v1/workspaces/team", drogon::Delete);
    ADD_METHOD_TO(WorkspaceController::getUserInvites, "/api/v1/workspaces/user-invites", drogon::Get);
    ADD_METHOD_TO(WorkspaceController::getIssues, "/api/v1/workspaces/issues", drogon::Get);
    ADD_METHOD_TO(WorkspaceController::saveIssues, "/api/v1/workspaces/issues", drogon::Post);
    METHOD_LIST_END

    void getTeamMembers(const drogon::HttpRequestPtr &req,
                        std::function<void(const drogon::HttpResponsePtr &)> &&callback);

    void addTeamMember(const drogon::HttpRequestPtr &req,
                       std::function<void(const drogon::HttpResponsePtr &)> &&callback);

    void removeTeamMember(const drogon::HttpRequestPtr &req,
                          std::function<void(const drogon::HttpResponsePtr &)> &&callback);

    void getUserInvites(const drogon::HttpRequestPtr &req,
                        std::function<void(const drogon::HttpResponsePtr &)> &&callback);

    void getIssues(const drogon::HttpRequestPtr &req,
                   std::function<void(const drogon::HttpResponsePtr &)> &&callback);

    void saveIssues(const drogon::HttpRequestPtr &req,
                    std::function<void(const drogon::HttpResponsePtr &)> &&callback);
};
