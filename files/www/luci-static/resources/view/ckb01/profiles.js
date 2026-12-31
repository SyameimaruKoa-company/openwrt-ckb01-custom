'use strict';
'require view';
'require fs';
'require ui';

return view.extend({
    load: function() {
        return fs.exec('/opt/apps/profiles/switch.sh', [ 'status' ]).then(function(res) {
            var out = { current: '', profiles: [], synced: [], configs: [] };
            (res.stdout || '').split('\n').forEach(function(line) {
                var m;
                if ((m = /^current:\s*(\S+)/.exec(line))) out.current = m[1];
                else if ((m = /^profile:\s*(\S+)/.exec(line))) out.profiles.push(m[1]);
                else if ((m = /^synced:\s*(\S+)/.exec(line))) out.synced.push(m[1]);
                else if ((m = /^config:\s*(\S+)/.exec(line))) out.configs.push(m[1]);
            });
            return out;
        });
    },

    run: function(args, reload) {
        return fs.exec('/opt/apps/profiles/switch.sh', args).then(function(res) {
            if (res.code !== 0)
                ui.addNotification(null, E('p', {}, res.stderr || res.stdout || _('失敗')), 'danger');
            else if (reload)
                location.reload();
            return res;
        }).catch(function(e) {
            ui.addNotification(null, E('p', {}, String(e)), 'danger');
        });
    },

    handleSwitch: function(profile) {
        if (!confirm(_('プロファイル「%s」へ切り替えて再起動する？').format(profile)))
            return;
        ui.showModal(_('プロファイル切替中'), [
            E('p', { 'class': 'spinning' }, _('保存して「%s」で再起動中…').format(profile))
        ]);
        this.run([ 'switch', profile ], false);
    },

    handleDelete: function(profile) {
        if (!confirm(_('プロファイル「%s」を削除する？').format(profile)))
            return;
        this.run([ 'delete', profile ], true);
    },

    handleAdd: function() {
        var name = document.getElementById('ckb01-new-profile').value.trim();
        if (!/^[a-z0-9_-]+$/.test(name)) {
            ui.addNotification(null, E('p', {}, _('プロファイル名が不正じゃ')), 'danger');
            return;
        }
        this.run([ 'add', name ], true);
    },

    handlePersist: function() {
        fs.exec('/usr/sbin/ckb01-save', []).then(function(res) {
            if (res.code !== 0)
                ui.addNotification(null, E('p', {}, res.stderr || res.stdout || _('失敗')), 'danger');
            else
                ui.addNotification(null, E('p', {}, _('永続化した')), 'info');
        }).catch(function(e) {
            ui.addNotification(null, E('p', {}, String(e)), 'danger');
        });
    },

    handleSync: function() {
        var checked = [];
        document.querySelectorAll('.ckb01-sync-check').forEach(function(cb) {
            if (cb.checked)
                checked.push(cb.value);
        });
        this.run([ 'sync-set', checked.join(',') ], true);
    },

    render: function(data) {
        var self = this;

        var profileRows = data.profiles.map(function(profile) {
            return E('div', { 'class': 'cbi-value' }, [
                E('label', { 'class': 'cbi-value-title' },
                    profile + (profile === data.current ? ' (' + _('現在') + ')' : '')),
                E('div', { 'class': 'cbi-value-field' }, [
                    E('button', {
                        'class': 'btn cbi-button cbi-button-apply',
                        'disabled': profile === data.current ? '' : null,
                        'click': ui.createHandlerFn(self, 'handleSwitch', profile)
                    }, _('切り替えて再起動')),
                    ' ',
                    E('button', {
                        'class': 'btn cbi-button cbi-button-negative',
                        'disabled': profile === data.current ? '' : null,
                        'click': ui.createHandlerFn(self, 'handleDelete', profile)
                    }, _('削除'))
                ])
            ]);
        });

        var syncRows = data.configs.map(function(name) {
            return E('div', { 'class': 'cbi-value' }, [
                E('label', { 'class': 'cbi-value-title' }, name),
                E('div', { 'class': 'cbi-value-field' }, [
                    E('input', {
                        'type': 'checkbox',
                        'class': 'ckb01-sync-check',
                        'value': name,
                        'checked': data.synced.indexOf(name) >= 0 ? '' : null
                    })
                ])
            ]);
        });

        return E('div', { 'class': 'cbi-map' }, [
            E('h2', {}, _('CKB01プロファイル')),
            E('div', { 'class': 'cbi-map-descr' },
                _('切替時は現在の設定を保存し、対象プロファイルを適用して保存・再起動する。同期ファイルは全プロファイル共通、未チェックはプロファイル毎に保持される。')),
            E('div', { 'class': 'cbi-section' }, [
                E('h3', {}, _('プロファイル'))
            ].concat(profileRows).concat([
                E('div', { 'class': 'cbi-value' }, [
                    E('label', { 'class': 'cbi-value-title' }, _('新規プロファイル')),
                    E('div', { 'class': 'cbi-value-field' }, [
                        E('input', { 'type': 'text', 'id': 'ckb01-new-profile', 'placeholder': 'travel' }),
                        ' ',
                        E('button', {
                            'class': 'btn cbi-button cbi-button-add',
                            'click': ui.createHandlerFn(self, 'handleAdd')
                        }, _('現在の設定から追加'))
                    ])
                ])
            ])),
            E('div', { 'class': 'cbi-section' }, [
                E('h3', {}, _('永続化')),
                E('div', { 'class': 'cbi-value' }, [
                    E('label', { 'class': 'cbi-value-title' }, _('現在の設定をモデムへ保存')),
                    E('div', { 'class': 'cbi-value-field' }, [
                        E('button', {
                            'class': 'btn cbi-button cbi-button-apply',
                            'click': ui.createHandlerFn(self, 'handlePersist')
                        }, _('永続化'))
                    ])
                ])
            ]),
            E('div', { 'class': 'cbi-section' }, [
                E('h3', {}, _('同期ファイル'))
            ].concat(syncRows).concat([
                E('div', { 'class': 'cbi-value' }, [
                    E('label', { 'class': 'cbi-value-title' }, ''),
                    E('div', { 'class': 'cbi-value-field' }, [
                        E('button', {
                            'class': 'btn cbi-button cbi-button-apply',
                            'click': ui.createHandlerFn(self, 'handleSync')
                        }, _('同期ファイルを保存'))
                    ])
                ])
            ]))
        ]);
    },

    handleSaveApply: null,
    handleSave: null,
    handleReset: null
});
